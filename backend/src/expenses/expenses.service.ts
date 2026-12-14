import { EntityManager } from '@mikro-orm/sqlite';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { addDays, daysBetween } from '../common/date.util.js';
import { serializeAdvanceRequest, serializeFundCode, serializeStaffRef, serializeTravelRequest } from '../common/serializers.js';
import {
  AdvanceRequest,
  FundCode,
  MEALS,
  type AdvanceDay,
  type Meal,
  MealRate,
  normalizeFundCode,
  TravelRequest,
  User,
} from '../entities/index.js';
import { advanceDecisionEmail, advanceRequestEmail } from '../mail/mail-templates.js';
import { MailService } from '../mail/mail.service.js';
import { type CreateAdvanceRequestDto, MAX_ADVANCE_DAYS, type MealRatesDto, type SaveFundCodeDto } from './expenses.dto.js';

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

  // Advance requests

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
    return serializeAdvanceRequest(await this.load(user, id));
  }

  /** What the new-advance form needs for a trip, and why it can't be submitted yet, if so. */
  async draft(user: User, travelId: number) {
    const travel = await this.loadOwnApprovedTravel(user, travelId);
    const rates = await this.rates();
    const { approver, blocker: fundBlocker } = await this.findApprover(user, travel);
    const open = await this.openAdvance(travel);
    const blocker =
      (open && `This trip already has an advance request (#${open.id}, ${open.status}).`) ||
      fundBlocker ||
      (MEALS.every((meal) => rates[meal] === 0) ? 'Meal rates have not been set yet. Ask an administrator to set them.' : null);
    return {
      travel: serializeTravelRequest(travel),
      dates: this.tripDates(travel),
      rates,
      approver: approver ? serializeStaffRef(approver) : null,
      blocker,
    };
  }

  async create(user: User, dto: CreateAdvanceRequestDto) {
    const travel = await this.loadOwnApprovedTravel(user, dto.travelId);
    const open = await this.openAdvance(travel);
    if (open) throw new ConflictException(`This trip already has an advance request (#${open.id}, ${open.status})`);
    const { approver, blocker } = await this.findApprover(user, travel);
    if (!approver) throw new BadRequestException(blocker);

    const dates = this.tripDates(travel);
    const byDate = new Map(dto.days.map((day) => [day.date, day]));
    if (byDate.size !== dto.days.length) throw new BadRequestException('Each date can only appear once');
    const outside = [...byDate.keys()].find((date) => !dates.includes(date));
    if (outside) throw new BadRequestException(`${outside} is not a day of this trip`);
    const days: AdvanceDay[] = dates.map((date) => {
      const day = byDate.get(date);
      return { date, breakfast: !!day?.breakfast, lunch: !!day?.lunch, dinner: !!day?.dinner };
    });

    const rates = await this.rates();
    const counts = Object.fromEntries(MEALS.map((meal) => [meal, days.filter((day) => day[meal]).length])) as Rates;
    if (MEALS.every((meal) => counts[meal] === 0)) throw new BadRequestException('Tick at least one meal');
    const unpriced = MEALS.filter((meal) => counts[meal] > 0 && rates[meal] === 0);
    if (unpriced.length) throw new BadRequestException(`No rate is set for ${unpriced.join(' and ')}. Ask an administrator to set it.`);

    const advance = this.em.create(AdvanceRequest, {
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
    await this.mail.send(advanceRequestEmail(approver.email, approver.name, user.name, this.summary(advance), this.link(advance)));
    return serializeAdvanceRequest(advance);
  }

  async decide(user: User, id: number, approve: boolean, comment?: string) {
    const advance = await this.load(user, id);
    if (advance.approver.id !== user.id) throw new ForbiddenException('Only the fund code manager can approve or reject this advance');
    this.assertPending(advance);
    advance.status = approve ? 'approved' : 'rejected';
    advance.decisionComment = comment?.trim() || null;
    advance.decidedAt = new Date();
    await this.em.flush();
    const { requester } = advance;
    await this.mail.send(advanceDecisionEmail(requester.email, requester.name, approve, user.name, this.summary(advance), this.link(advance)));
    return serializeAdvanceRequest(advance);
  }

  async cancel(user: User, id: number) {
    const advance = await this.load(user, id);
    if (advance.requester.id !== user.id) throw new ForbiddenException('Only the requester can cancel this advance');
    this.assertPending(advance);
    advance.status = 'cancelled';
    await this.em.flush();
    return serializeAdvanceRequest(advance);
  }

  private async list(where: Partial<Record<'requester' | 'approver', User>>) {
    const advances = await this.em.find(AdvanceRequest, where, { populate: POPULATE, orderBy: { createdAt: 'desc', id: 'desc' } });
    return advances.map(serializeAdvanceRequest);
  }

  /** Visible to the requester, the fund code manager and admins. */
  private async load(user: User, id: number) {
    const advance = await this.em.findOne(AdvanceRequest, id, { populate: POPULATE });
    if (!advance) throw new NotFoundException('Advance request not found');
    if (user.role !== 'admin' && advance.requester.id !== user.id && advance.approver.id !== user.id) {
      throw new ForbiddenException('You cannot view this advance request');
    }
    return advance;
  }

  private async loadOwnApprovedTravel(user: User, travelId: number) {
    const travel = await this.em.findOne(TravelRequest, travelId, { populate: ['traveller', 'approver'] });
    if (!travel || travel.traveller.id !== user.id) throw new NotFoundException('Travel request not found');
    if (travel.status !== 'approved') throw new BadRequestException('An advance can only be requested once the trip is approved');
    if (daysBetween(travel.departureDate, travel.returnDate) >= MAX_ADVANCE_DAYS) {
      throw new BadRequestException(`An advance can cover at most ${MAX_ADVANCE_DAYS} days`);
    }
    return travel;
  }

  private async findApprover(user: User, travel: TravelRequest): Promise<{ approver: User | null; blocker: string | null }> {
    if (!travel.fundCode) return { approver: null, blocker: 'This trip has no fund code, so there is nobody to approve an advance.' };
    const code = normalizeFundCode(travel.fundCode);
    const fundCode = await this.em.findOne(FundCode, { code }, { populate: ['manager'] });
    const manager = fundCode?.manager;
    if (!manager || !manager.isActive) {
      return { approver: null, blocker: `Nobody manages fund code ${code} yet. Ask an administrator to set its manager.` };
    }
    if (manager.id === user.id) {
      return { approver: null, blocker: `You manage fund code ${code}, so you cannot approve your own advance. Ask an administrator.` };
    }
    return { approver: manager, blocker: null };
  }

  private async openAdvance(travel: TravelRequest) {
    return this.em.findOne(AdvanceRequest, { travel, status: { $in: ['pending', 'approved'] } });
  }

  private tripDates(travel: TravelRequest) {
    return Array.from({ length: daysBetween(travel.departureDate, travel.returnDate) + 1 }, (_, i) => addDays(travel.departureDate, i));
  }

  private async loadManager(id: number) {
    const manager = await this.em.findOne(User, id);
    if (!manager || !manager.isActive) throw new BadRequestException('Choose an active user to manage this fund code');
    return manager;
  }

  private assertPending(advance: AdvanceRequest) {
    if (advance.status !== 'pending') throw new BadRequestException(`This advance has already been ${advance.status}`);
  }

  private summary(advance: AdvanceRequest) {
    return `RWF ${rwf.format(advance.total)} for meals on the trip to ${advance.travel.destination} (fund code ${advance.fundCode})`;
  }

  private link(advance: AdvanceRequest) {
    return `${(this.config.get<string>('APP_URL') ?? 'http://localhost:3000').replace(/\/$/, '')}/expenses/${advance.id}`;
  }
}
