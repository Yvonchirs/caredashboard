import { EntityManager } from '@mikro-orm/sqlite';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { serializeTravelRequest } from '../common/serializers.js';
import { TravelRequest, User } from '../entities/index.js';
import { travelDecisionEmail, travelRequestEmail } from '../mail/mail-templates.js';
import { MailService } from '../mail/mail.service.js';
import type { CreateTravelRequestDto } from './travel.dto.js';

const CODE_FIELDS = ['businessUnit', 'account', 'deptId', 'fundCode', 'projectId', 'activityId', 'sourceType', 'category'] as const;

/** Pending first, then most recent departure first. */
const ORDER = { departureDate: 'desc', id: 'desc' } as const;

@Injectable()
export class TravelService {
  constructor(
    private readonly em: EntityManager,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  async mine(user: User) {
    return this.list({ traveller: user });
  }

  async toApprove(user: User) {
    return this.list({ approver: user });
  }

  async all() {
    return this.list({});
  }

  async findOne(user: User, id: number) {
    return serializeTravelRequest(await this.load(user, id));
  }

  async create(user: User, dto: CreateTravelRequestDto) {
    if (!user.manager) {
      throw new BadRequestException('You have no line manager set, so there is nobody to approve your request. Ask an administrator to set one.');
    }
    if (dto.returnDate < dto.departureDate || (dto.returnDate === dto.departureDate && dto.departureTime && dto.returnTime && dto.returnTime < dto.departureTime)) {
      throw new BadRequestException('The return must be after the departure');
    }
    const manager = await this.em.findOneOrFail(User, user.manager.id);
    const request = this.em.create(TravelRequest, {
      traveller: user,
      approver: manager,
      destination: dto.destination.trim(),
      purpose: dto.purpose.trim(),
      departureDate: dto.departureDate,
      departureTime: dto.departureTime || null,
      returnDate: dto.returnDate,
      returnTime: dto.returnTime || null,
      ...Object.fromEntries(CODE_FIELDS.map((field) => [field, dto[field]?.trim() || null])),
      comments: dto.comments?.trim() || null,
    });
    await this.em.flush();
    await this.mail.send(travelRequestEmail(manager.email, manager.name, user.name, this.summary(request), this.link(request)));
    return serializeTravelRequest(request);
  }

  async decide(user: User, id: number, approve: boolean, comment?: string) {
    const request = await this.load(user, id);
    if (request.approver.id !== user.id) throw new ForbiddenException('Only the traveller’s manager can approve or reject this request');
    this.assertPending(request);
    request.status = approve ? 'approved' : 'rejected';
    request.decisionComment = comment?.trim() || null;
    request.decidedAt = new Date();
    await this.em.flush();
    const { traveller } = request;
    await this.mail.send(travelDecisionEmail(traveller.email, traveller.name, approve, user.name, this.summary(request), this.link(request)));
    return serializeTravelRequest(request);
  }

  async cancel(user: User, id: number) {
    const request = await this.load(user, id);
    if (request.traveller.id !== user.id) throw new ForbiddenException('Only the traveller can cancel this request');
    this.assertPending(request);
    request.status = 'cancelled';
    await this.em.flush();
    return serializeTravelRequest(request);
  }

  private async list(where: Partial<Record<'traveller' | 'approver', User>>) {
    const requests = await this.em.find(TravelRequest, where, { populate: ['traveller', 'approver'], orderBy: ORDER });
    const rank = (request: TravelRequest) => (request.status === 'pending' ? 0 : 1);
    return requests.sort((a, b) => rank(a) - rank(b)).map(serializeTravelRequest);
  }

  /** Visible to the traveller, their approver and admins. */
  private async load(user: User, id: number) {
    const request = await this.em.findOne(TravelRequest, id, { populate: ['traveller', 'approver'] });
    if (!request) throw new NotFoundException('Travel request not found');
    if (user.role !== 'admin' && request.traveller.id !== user.id && request.approver.id !== user.id) {
      throw new ForbiddenException('You cannot view this travel request');
    }
    return request;
  }

  private assertPending(request: TravelRequest) {
    if (request.status !== 'pending') throw new BadRequestException(`This request has already been ${request.status}`);
  }

  private summary(request: TravelRequest) {
    const dates = request.departureDate === request.returnDate ? request.departureDate : `${request.departureDate} to ${request.returnDate}`;
    return `${request.destination}, ${dates}`;
  }

  private link(request: TravelRequest) {
    return `${(this.config.get<string>('APP_URL') ?? 'http://localhost:3000').replace(/\/$/, '')}/travel/${request.id}`;
  }
}
