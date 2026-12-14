import { EntityManager } from '@mikro-orm/sqlite';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { addDays, daysBetween, nowInAppTz } from '../common/date.util.js';
import { serializeExpenseRequest, serializeFundCode, serializeStaffRef, serializeTravelRequest } from '../common/serializers.js';
import {
  ExpenseRequest,
  FundCode,
  MEALS,
  type ExpenseDay,
  type ExpenseKind,
  type Meal,
  MealRate,
  normalizeFundCode,
  TravelRequest,
  User,
} from '../entities/index.js';
import { expenseDecisionEmail, expenseRequestEmail } from '../mail/mail-templates.js';
import { MailService } from '../mail/mail.service.js';
import { type CreateExpenseRequestDto, MAX_EXPENSE_DAYS, type MealRatesDto, type SaveFundCodeDto } from './expenses.dto.js';

type Rates = Record<Meal, number>;

const POPULATE = ['travel', 'travel.traveller', 'travel.approver', 'requester', 'approver'] as const;
const rwf = new Intl.NumberFormat('en-US');

@Injectable()
export class ExpensesService {
  constructor(
    private readonly em: EntityManager,
    private readonly mail: MailService,
    private readonly config: ConfigService,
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

  async fundCodes() {
    const codes = await this.em.find(FundCode, {}, { populate: ['manager'], orderBy: { code: 'asc' } });
    return codes.map(serializeFundCode);
  }

  async createFundCode(dto: SaveFundCodeDto) {
    const code = normalizeFundCode(dto.code);
    if (await this.em.count(FundCode, { code })) throw new ConflictException(`Fund code ${code} already exists`);
    const fundCode = this.em.create(FundCode, { code, name: dto.name?.trim() || null, manager: await this.loadManager(dto.managerId) });
    await this.em.flush();
    return serializeFundCode(fundCode);
  }

  async updateFundCode(id: number, dto: SaveFundCodeDto) {
    const fundCode = await this.em.findOne(FundCode, id);
    if (!fundCode) throw new NotFoundException('Fund code not found');
    const code = normalizeFundCode(dto.code);
    if (code !== fundCode.code && (await this.em.count(FundCode, { code }))) throw new ConflictException(`Fund code ${code} already exists`);
    fundCode.code = code;
    fundCode.name = dto.name?.trim() || null;
    fundCode.manager = await this.loadManager(dto.managerId);
    await this.em.flush();
    return serializeFundCode(fundCode);
  }

  async deleteFundCode(id: number) {
    const fundCode = await this.em.findOne(FundCode, id);
    if (!fundCode) throw new NotFoundException('Fund code not found');
    await this.em.remove(fundCode).flush();
  }

  // Expense requests: an advance before or during the trip, a reimbursement claim once it is over

  async mine(user: User) {
    return this.list({ requester: user });
  }

  async toApprove(user: User) {
    return this.list({ approver: user });
  }

  async all() {
    return this.list({});
  }

  async findOne(user: User, id: number) {
    return serializeExpenseRequest(await this.load(user, id));
  }

  /** What the new-request form needs for a trip, and why it can't be submitted, if so. */
  async draft(user: User, travelId: number) {
    const travel = await this.loadOwnApprovedTravel(user, travelId);
    const rates = await this.rates();
    const { approver, blocker: fundBlocker } = await this.findApprover(user, travel);
    const open = await this.openRequest(travel);
    const blocker =
      (open && this.openMessage(open)) ||
      fundBlocker ||
      (MEALS.every((meal) => rates[meal] === 0) ? 'Meal rates have not been set yet. Ask an administrator to set them.' : null);
    return {
      travel: serializeTravelRequest(travel),
      dates: this.tripDates(travel),
      rates,
      kind: this.kindFor(travel),
      approver: approver ? serializeStaffRef(approver) : null,
      blocker,
    };
  }

  async create(user: User, dto: CreateExpenseRequestDto) {
    const travel = await this.loadOwnApprovedTravel(user, dto.travelId);
    const open = await this.openRequest(travel);
    if (open) throw new ConflictException(this.openMessage(open));
    const { approver, blocker } = await this.findApprover(user, travel);
    if (!approver) throw new BadRequestException(blocker);

    const dates = this.tripDates(travel);
    const byDate = new Map(dto.days.map((day) => [day.date, day]));
    if (byDate.size !== dto.days.length) throw new BadRequestException('Each date can only appear once');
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

    const request = this.em.create(ExpenseRequest, {
      kind: this.kindFor(travel),
      travel,
      requester: user,
      approver,
      fundCode: normalizeFundCode(travel.fundCode!),
      days,
      breakfastRate: rates.breakfast,
      lunchRate: rates.lunch,
      dinnerRate: rates.dinner,
      total: MEALS.reduce((sum, meal) => sum + counts[meal] * rates[meal], 0),
    });
    await this.em.flush();
    await this.mail.send(expenseRequestEmail(approver.email, request.kind, approver.name, user.name, this.summary(request), this.link(request)));
    return serializeExpenseRequest(request);
  }

  async decide(user: User, id: number, approve: boolean, comment?: string) {
    const request = await this.load(user, id);
    if (request.approver.id !== user.id) throw new ForbiddenException('Only the fund code manager can approve or reject this request');
    this.assertPending(request);
    request.status = approve ? 'approved' : 'rejected';
    request.decisionComment = comment?.trim() || null;
    request.decidedAt = new Date();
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
    this.assertPending(request);
    request.status = 'cancelled';
    await this.em.flush();
    return serializeExpenseRequest(request);
  }

  private async list(where: Partial<Record<'requester' | 'approver', User>>) {
    const requests = await this.em.find(ExpenseRequest, where, { populate: POPULATE, orderBy: { createdAt: 'desc', id: 'desc' } });
    return requests.map(serializeExpenseRequest);
  }

  /** Visible to the requester, the fund code manager and admins. */
  private async load(user: User, id: number) {
    const request = await this.em.findOne(ExpenseRequest, id, { populate: POPULATE });
    if (!request) throw new NotFoundException('Expense request not found');
    if (user.role !== 'admin' && request.requester.id !== user.id && request.approver.id !== user.id) {
      throw new ForbiddenException('You cannot view this expense request');
    }
    return request;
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
    const fundCode = await this.em.findOne(FundCode, { code }, { populate: ['manager'] });
    const manager = fundCode?.manager;
    if (!manager || !manager.isActive) {
      return { approver: null, blocker: `Nobody manages fund code ${code} yet. Ask an administrator to set its manager.` };
    }
    if (manager.id === user.id) {
      return { approver: null, blocker: `You manage fund code ${code}, so you cannot approve your own request. Ask an administrator.` };
    }
    return { approver: manager, blocker: null };
  }

  /** One pending or approved request per trip, of either kind, so nobody is paid twice. */
  private async openRequest(travel: TravelRequest) {
    return this.em.findOne(ExpenseRequest, { travel, status: { $in: ['pending', 'approved'] } });
  }

  private openMessage(open: ExpenseRequest) {
    const what = open.kind === 'advance' ? 'an advance' : 'a reimbursement claim';
    return `This trip already has ${what} (#${open.id}, ${open.status}).`;
  }

  /** The trip is over once its return date and time have passed (end of the day when no time is set), Kigali time. */
  private kindFor(travel: TravelRequest): ExpenseKind {
    const { date, time } = nowInAppTz();
    const over = date > travel.returnDate || (date === travel.returnDate && !!travel.returnTime && time >= travel.returnTime);
    return over ? 'reimbursement' : 'advance';
  }

  private tripDates(travel: TravelRequest) {
    return Array.from({ length: daysBetween(travel.departureDate, travel.returnDate) + 1 }, (_, i) => addDays(travel.departureDate, i));
  }

  private async loadManager(id: number) {
    const manager = await this.em.findOne(User, id);
    if (!manager || !manager.isActive) throw new BadRequestException('Choose an active user to manage this fund code');
    return manager;
  }

  private assertPending(request: ExpenseRequest) {
    if (request.status !== 'pending') throw new BadRequestException(`This request has already been ${request.status}`);
  }

  private summary(request: ExpenseRequest) {
    return `RWF ${rwf.format(request.total)} for meals on the trip to ${request.travel.destination} (fund code ${request.fundCode})`;
  }

  private link(request: ExpenseRequest) {
    return `${(this.config.get<string>('APP_URL') ?? 'http://localhost:3000').replace(/\/$/, '')}/expenses/${request.id}`;
  }
}
