import type { FilterQuery } from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/sqlite';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { addDays, daysBetween } from '../common/date.util.js';
import { searchConditions } from '../common/search.js';
import { serializeExpenseRequest, serializeFundCode, serializeOtherFundCode, serializeStaffRef, serializeTravelRequest } from '../common/serializers.js';
import {
  ExpenseRequest,
  FundCode,
  MEALS,
  type ExpenseAction,
  type ExpenseDay,
  type ExpenseKind,
  type ExpenseStatus,
  type Meal,
  MealRate,
  normalizeFundCode,
  Project,
  TravelRequest,
  TravelSignOff,
  User,
} from '../entities/index.js';
import { expenseCheckEmail, expenseDecisionEmail, expenseRequestEmail, expenseReturnedEmail } from '../mail/mail-templates.js';
import { MailService } from '../mail/mail.service.js';
import { FinancePackService } from './finance-pack.service.js';
import {
  type CreateExpenseRequestDto,
  type ExpenseDayDto,
  MAX_EXPENSE_DAYS,
  type MealRatesDto,
  type AssignFundManagerDto,
  type UpdateExpenseDaysDto,
} from './expenses.dto.js';

type Rates = Record<Meal, number>;

const SEARCHED = ['fundCode', 'travel.destination', 'travel.purpose', 'requester.name', 'approver.name'];

const POPULATE = ['travel', 'travel.traveller', 'travel.approver', 'requester', 'approver', 'checkedBy'] as const;
/** Statuses that block another request on the same trip, so nobody is paid twice. */
const OPEN: ExpenseStatus[] = ['checking', 'pending', 'returned', 'approved'];

type TripStage = 'before' | 'under-way' | 'complete';
/** What the form offers at each stage; under way it is blocked, and shows the claim it will become. */
const KIND: Record<TripStage, ExpenseKind> = { before: 'advance', 'under-way': 'reimbursement', complete: 'reimbursement' };
const UNDER_WAY =
  'Advances can only be requested until your arrival is signed. Once your departure is signed too, you can claim reimbursement.';
const rwf = new Intl.NumberFormat('en-US');

@Injectable()
export class ExpensesService {
  constructor(
    private readonly em: EntityManager,
    private readonly mail: MailService,
    private readonly config: ConfigService,
    private readonly financePacks: FinancePackService,
  ) {}

  // Meal rates

  async rates(): Promise<Rates> {
    const rows = await this.em.find(MealRate, {});
    return Object.fromEntries(MEALS.map((meal) => [meal, rows.find((row) => row.meal === meal)?.amount ?? 0])) as Rates;
  }

  async saveRates(dto: MealRatesDto) {
    await this.em.upsertMany(
      MealRate,
      MEALS.map((meal) => ({ meal, amount: dto[meal] })),
    );
    return this.rates();
  }

  // Fund codes

  /** Every project code, then the typed-in codes, with the manager who approves expenses charged to each. */
  async fundCodes() {
    const projects = await this.em.find(Project, {}, { populate: ['fundManager'], orderBy: { isActive: 'desc', code: 'asc' } });
    const others = await this.em.find(FundCode, {}, { populate: ['manager'], orderBy: { code: 'asc' } });
    return [...projects.map(serializeFundCode), ...others.map(serializeOtherFundCode)];
  }

  /** A project code keeps its manager on the project; any other code is stored on its own. */
  async assignFundManager(dto: AssignFundManagerDto) {
    const code = normalizeFundCode(dto.code);
    const manager = await this.loadManager(dto.managerId);
    const project = await this.findProjectByCode(code);
    if (project) {
      project.fundManager = manager;
      await this.em.flush();
      return serializeFundCode(project);
    }
    const fundCode = (await this.em.findOne(FundCode, { code })) ?? this.em.create(FundCode, { code, manager });
    fundCode.manager = manager;
    await this.em.flush();
    return serializeOtherFundCode(fundCode);
  }

  async removeFundManager(rawCode: string) {
    const code = normalizeFundCode(rawCode);
    const project = await this.findProjectByCode(code);
    if (project?.fundManager) {
      project.fundManager = null;
    } else {
      const fundCode = await this.em.findOne(FundCode, { code });
      if (!fundCode) throw new NotFoundException(`Fund code ${code} has no manager`);
      this.em.remove(fundCode);
    }
    await this.em.flush();
  }

  private async findProjectByCode(code: string) {
    const projects = await this.em.find(Project, {}, { populate: ['fundManager'] });
    return projects.find((project) => normalizeFundCode(project.code) === code) ?? null;
  }

  // Expense requests: an advance before or during the trip, a reimbursement claim once it is over.
  // Flow: requester → any expense controller checks it against the policy → fund code manager approves.
  // A controller (while checking) or the manager (while pending) can send it back for the requester to edit.

  async mine(user: User, q?: string) {
    return this.list({ requester: user }, q);
  }

  async toApprove(user: User, q?: string) {
    return this.list({ approver: user }, q);
  }

  async toCheck(user: User, q?: string) {
    if (!user.isExpenseController) throw new ForbiddenException('Only expense controllers can check requests');
    return this.list({ requester: { $ne: user.id }, $or: [{ status: 'checking' }, { checkedBy: user }] }, q);
  }

  /** Checked and approved requests, whose finance pack can be downloaded. */
  async readyForFinance(user: User, q?: string) {
    if (!user.isExpenseController && user.role !== 'admin') throw new ForbiddenException('Only expense controllers and admins can see this list');
    return this.list({ status: 'approved', checkedBy: { $ne: null } }, q);
  }

  async all(q?: string) {
    return this.list({}, q);
  }

  async findOne(user: User, id: number) {
    return serializeExpenseRequest(await this.load(user, id));
  }

  async financePack(user: User, id: number) {
    const request = await this.load(user, id);
    if (request.status !== 'approved' || !request.checkedBy) {
      throw new BadRequestException('The finance pack is available once the request has been checked against the policy and approved');
    }
    const signOffs = await this.em.find(TravelSignOff, { request: request.travel }, { orderBy: { date: 'asc', time: 'asc', id: 'asc' } });
    return this.financePacks.generate(request, signOffs);
  }

  /** What the new-request form needs for a trip, and why it can't be submitted, if so. */
  async draft(user: User, travelId: number) {
    const travel = await this.loadOwnApprovedTravel(user, travelId);
    const rates = await this.rates();
    const { approver, blocker: fundBlocker } = await this.findApprover(user, travel);
    const open = await this.openRequest(travel);
    const stage = await this.stageOf(travel);
    const blocker =
      (open && this.openMessage(open)) ||
      (stage === 'under-way' ? UNDER_WAY : null) ||
      fundBlocker ||
      (MEALS.every((meal) => rates[meal] === 0) ? 'Meal rates have not been set yet. Ask an administrator to set them.' : null) ||
      ((await this.controllers(user)).length === 0 ? 'No expense controller has been assigned yet. Ask an administrator.' : null);
    return {
      travel: serializeTravelRequest(travel),
      dates: this.tripDates(travel),
      rates,
      kind: KIND[stage],
      approver: approver ? serializeStaffRef(approver) : null,
      blocker,
    };
  }

  async create(user: User, dto: CreateExpenseRequestDto) {
    const travel = await this.loadOwnApprovedTravel(user, dto.travelId);
    const open = await this.openRequest(travel);
    if (open) throw new ConflictException(this.openMessage(open));
    const kind = await this.allowedKind(travel);
    const { approver, blocker } = await this.findApprover(user, travel);
    if (!approver) throw new BadRequestException(blocker);
    const controllers = await this.requireControllers(user);

    const request = this.em.create(ExpenseRequest, {
      kind,
      travel,
      requester: user,
      approver,
      fundCode: normalizeFundCode(travel.fundCode!),
      ...(await this.priceDays(travel, dto.days)),
      history: [this.event('submitted', user)],
    });
    await this.em.flush();
    await this.notifyControllers(controllers, request);
    return serializeExpenseRequest(request);
  }

  /** The requester edits a request that was sent back; it goes through the check again, at today's rates. */
  async resubmit(user: User, id: number, dto: UpdateExpenseDaysDto) {
    const request = await this.load(user, id);
    if (request.requester.id !== user.id) throw new ForbiddenException('Only the requester can edit this request');
    if (request.status !== 'returned') throw new BadRequestException('Only a request that was sent back can be edited');
    const travel = await this.loadOwnApprovedTravel(user, request.travel.id);
    if ((await this.allowedKind(travel)) !== request.kind) {
      throw new BadRequestException(
        request.kind === 'advance'
          ? 'Your arrival is signed, so this advance can no longer be resubmitted. Cancel it and claim reimbursement once your departure is signed.'
          : 'This claim can only be resubmitted once your arrival and departure are signed.',
      );
    }
    const { approver, blocker } = await this.findApprover(user, travel);
    if (!approver) throw new BadRequestException(blocker);
    const controllers = await this.requireControllers(user);

    Object.assign(request, await this.priceDays(travel, dto.days));
    request.approver = approver;
    request.fundCode = normalizeFundCode(travel.fundCode!);
    request.status = 'checking';
    request.checkedBy = null;
    request.checkedAt = null;
    this.record(request, 'resubmitted', user);
    await this.em.flush();
    await this.notifyControllers(controllers, request);
    return serializeExpenseRequest(request);
  }

  async check(user: User, id: number, comment?: string) {
    const request = await this.load(user, id);
    this.assertCanCheck(user, request);
    if (request.approver.id === user.id) {
      throw new ForbiddenException('You approve this request as fund code manager, so another controller must check it');
    }
    request.status = 'pending';
    request.checkedBy = user;
    request.checkedAt = new Date();
    this.record(request, 'checked', user, comment);
    await this.em.flush();
    const { approver } = request;
    await this.mail.send(
      expenseRequestEmail(approver.email, request.kind, approver.name, request.requester.name, user.name, this.summary(request), this.link(request)),
    );
    return serializeExpenseRequest(request);
  }

  async sendBack(user: User, id: number, comment: string) {
    const request = await this.load(user, id);
    if (request.status === 'checking') this.assertCanCheck(user, request);
    else if (request.status === 'pending') {
      if (request.approver.id !== user.id) throw new ForbiddenException('Only the fund code manager can send this request back now');
    } else throw new BadRequestException(`This request is ${this.statusText(request.status)}, so it cannot be sent back`);
    request.status = 'returned';
    this.record(request, 'returned', user, comment);
    await this.em.flush();
    const { requester } = request;
    await this.mail.send(expenseReturnedEmail(requester.email, request.kind, requester.name, user.name, comment.trim(), this.summary(request), this.link(request)));
    return serializeExpenseRequest(request);
  }

  async decide(user: User, id: number, approve: boolean, comment?: string) {
    const request = await this.load(user, id);
    if (request.approver.id !== user.id) throw new ForbiddenException('Only the fund code manager can approve or reject this request');
    if (request.status !== 'pending') throw new BadRequestException(`This request is ${this.statusText(request.status)}, so it cannot be decided now`);
    request.status = approve ? 'approved' : 'rejected';
    request.decisionComment = comment?.trim() || null;
    request.decidedAt = new Date();
    this.record(request, approve ? 'approved' : 'rejected', user, comment);
    await this.em.flush();
    const { requester } = request;
    await this.mail.send(
      expenseDecisionEmail(requester.email, request.kind, requester.name, approve, user.name, this.summary(request), this.link(request)),
    );
    return serializeExpenseRequest(request);
  }

  async cancel(user: User, id: number) {
    const request = await this.load(user, id);
    if (request.requester.id !== user.id) throw new ForbiddenException('Only the requester can cancel this request');
    if (!['checking', 'pending', 'returned'].includes(request.status)) {
      throw new BadRequestException(`This request is ${this.statusText(request.status)}, so it cannot be cancelled`);
    }
    request.status = 'cancelled';
    this.record(request, 'cancelled', user);
    await this.em.flush();
    return serializeExpenseRequest(request);
  }

  private async list(scope: FilterQuery<ExpenseRequest>, q?: string) {
    const search = searchConditions(q, SEARCHED);
    const where = search ? { $and: [scope, { $or: search as FilterQuery<ExpenseRequest>[] }] } : scope;
    const requests = await this.em.find(ExpenseRequest, where, { populate: POPULATE, orderBy: { createdAt: 'desc', id: 'desc' } });
    return requests.map(serializeExpenseRequest);
  }

  /** Visible to the requester, the fund code manager, expense controllers and admins. */
  private async load(user: User, id: number) {
    const request = await this.em.findOne(ExpenseRequest, id, { populate: POPULATE });
    if (!request) throw new NotFoundException('Expense request not found');
    const allowed = user.role === 'admin' || user.isExpenseController || request.requester.id === user.id || request.approver.id === user.id;
    if (!allowed) throw new ForbiddenException('You cannot view this expense request');
    return request;
  }

  private assertCanCheck(user: User, request: ExpenseRequest) {
    if (!user.isExpenseController) throw new ForbiddenException('Only expense controllers can check requests');
    if (request.requester.id === user.id) throw new ForbiddenException('You cannot check your own request');
    if (request.status !== 'checking') throw new BadRequestException(`This request is ${this.statusText(request.status)}, so it cannot be checked`);
  }

  /** Active controllers other than the requester. */
  private async controllers(requester: User) {
    return this.em.find(User, { isExpenseController: true, isActive: true, id: { $ne: requester.id } });
  }

  private async requireControllers(requester: User) {
    const controllers = await this.controllers(requester);
    if (!controllers.length) throw new BadRequestException('No expense controller has been assigned yet. Ask an administrator.');
    return controllers;
  }

  private async notifyControllers(controllers: User[], request: ExpenseRequest) {
    const resubmitted = !!request.history?.some(({ action }) => action === 'returned');
    for (const controller of controllers) {
      await this.mail.send(
        expenseCheckEmail(controller.email, request.kind, controller.name, request.requester.name, resubmitted, this.summary(request), this.link(request)),
      );
    }
  }

  /** Validates the ticked meals against the trip and prices them at today's rates. */
  private async priceDays(travel: TravelRequest, input: ExpenseDayDto[]) {
    const dates = this.tripDates(travel);
    const byDate = new Map(input.map((day) => [day.date, day]));
    if (byDate.size !== input.length) throw new BadRequestException('Each date can only appear once');
    const outside = [...byDate.keys()].find((date) => !dates.includes(date));
    if (outside) throw new BadRequestException(`${outside} is not a day of this trip`);
    const days: ExpenseDay[] = dates.map((date) => {
      const day = byDate.get(date);
      return { date, breakfast: !!day?.breakfast, lunch: !!day?.lunch, dinner: !!day?.dinner };
    });

    const rates = await this.rates();
    const counts = Object.fromEntries(MEALS.map((meal) => [meal, days.filter((day) => day[meal]).length])) as Rates;
    if (MEALS.every((meal) => counts[meal] === 0)) throw new BadRequestException('Tick at least one meal');
    const unpriced = MEALS.filter((meal) => counts[meal] > 0 && rates[meal] === 0);
    if (unpriced.length) throw new BadRequestException(`No rate is set for ${unpriced.join(' and ')}. Ask an administrator to set it.`);
    return {
      days,
      breakfastRate: rates.breakfast,
      lunchRate: rates.lunch,
      dinnerRate: rates.dinner,
      total: MEALS.reduce((sum, meal) => sum + counts[meal] * rates[meal], 0),
    };
  }

  private event(action: ExpenseAction, user: User, comment?: string) {
    return { action, by: { id: user.id, name: user.name }, at: new Date().toISOString(), comment: comment?.trim() || null };
  }

  private record(request: ExpenseRequest, action: ExpenseAction, user: User, comment?: string) {
    request.history = [...(request.history ?? []), this.event(action, user, comment)];
  }

  private statusText(status: ExpenseStatus) {
    return { checking: 'waiting for a controller', pending: 'waiting for approval', returned: 'sent back', approved: 'approved', rejected: 'rejected', cancelled: 'cancelled' }[status];
  }

  private async loadOwnApprovedTravel(user: User, travelId: number) {
    const travel = await this.em.findOne(TravelRequest, travelId, { populate: ['traveller', 'approver'] });
    if (!travel || travel.traveller.id !== user.id) throw new NotFoundException('Travel request not found');
    if (travel.status !== 'approved') throw new BadRequestException('Expenses can only be requested once the trip is approved');
    if (daysBetween(travel.departureDate, travel.returnDate) >= MAX_EXPENSE_DAYS) {
      throw new BadRequestException(`An expense request can cover at most ${MAX_EXPENSE_DAYS} days`);
    }
    return travel;
  }

  private async findApprover(user: User, travel: TravelRequest): Promise<{ approver: User | null; blocker: string | null }> {
    if (!travel.fundCode) return { approver: null, blocker: 'This trip has no fund code, so there is nobody to approve the request.' };
    const code = normalizeFundCode(travel.fundCode);
    const project = await this.findProjectByCode(code);
    const manager = project?.fundManager ?? (await this.em.findOne(FundCode, { code }, { populate: ['manager'] }))?.manager;
    if (!manager || !manager.isActive) {
      return { approver: null, blocker: `Nobody manages fund code ${code} yet. Ask an administrator to assign its manager under Expense settings.` };
    }
    if (manager.id === user.id) {
      return { approver: null, blocker: `You manage fund code ${code}, so you cannot approve your own request. Ask an administrator.` };
    }
    return { approver: manager, blocker: null };
  }

  private async openRequest(travel: TravelRequest) {
    return this.em.findOne(ExpenseRequest, { travel, status: { $in: OPEN } });
  }

  private openMessage(open: ExpenseRequest) {
    const what = open.kind === 'advance' ? 'an advance' : 'a reimbursement claim';
    return `This trip already has ${what} (#${open.id}, ${this.statusText(open.status)}).`;
  }

  /**
   * before: no arrival signed yet, so an advance is allowed (even once the trip has started).
   * complete: an arrival is signed and the latest sign-off is a departure, so a reimbursement claim is allowed.
   * under-way: anything in between, when neither is allowed.
   */
  private async stageOf(travel: TravelRequest): Promise<TripStage> {
    const signOffs = await this.em.find(TravelSignOff, { request: travel }, { orderBy: { date: 'asc', time: 'asc', id: 'asc' } });
    if (signOffs.some(({ kind }) => kind === 'arrival') && signOffs.at(-1)?.kind === 'departure') return 'complete';
    return signOffs.some(({ kind }) => kind === 'arrival') ? 'under-way' : 'before';
  }

  private async allowedKind(travel: TravelRequest): Promise<ExpenseKind> {
    const stage = await this.stageOf(travel);
    if (stage === 'under-way') throw new BadRequestException(UNDER_WAY);
    return KIND[stage];
  }

  private tripDates(travel: TravelRequest) {
    return Array.from({ length: daysBetween(travel.departureDate, travel.returnDate) + 1 }, (_, i) => addDays(travel.departureDate, i));
  }

  private async loadManager(id: number) {
    const manager = await this.em.findOne(User, id);
    if (!manager || !manager.isActive) throw new BadRequestException('Choose an active user to manage this fund code');
    return manager;
  }

  private summary(request: ExpenseRequest) {
    return `RWF ${rwf.format(request.total)} for meals on the trip to ${request.travel.destination} (fund code ${request.fundCode})`;
  }

  private link(request: ExpenseRequest) {
    return `${(this.config.get<string>('APP_URL') ?? 'http://localhost:3000').replace(/\/$/, '')}/expenses/${request.id}`;
  }
}
