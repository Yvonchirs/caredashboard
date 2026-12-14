import { EntityManager, type FilterQuery } from '@mikro-orm/sqlite';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { searchConditions } from '../common/search.js';
import { serializeTravelRequest, serializeTravelSignOff } from '../common/serializers.js';
import { TravelRequest, TravelSignOff, User } from '../entities/index.js';
import { travelDecisionEmail, travelRequestEmail, travelReturnedEmail } from '../mail/mail-templates.js';
import { MailService } from '../mail/mail.service.js';
import { GeocodingService } from './geocoding.service.js';
import type { CreateTravelRequestDto, CreateTravelSignOffDto, TravelFilterQueryDto } from './travel.dto.js';

const CODE_FIELDS = ['businessUnit', 'account', 'deptId', 'fundCode', 'projectId', 'activityId', 'sourceType', 'category'] as const;

/** Most recently submitted first. */
const ORDER = { createdAt: 'desc', id: 'desc' } as const;

@Injectable()
export class TravelService {
  constructor(
    private readonly em: EntityManager,
    private readonly mail: MailService,
    private readonly config: ConfigService,
    private readonly geocoding: GeocodingService,
  ) {}

  async placeName(latitude: number, longitude: number) {
    return { name: await this.geocoding.placeName(latitude, longitude) };
  }

  async mine(user: User, filters: TravelFilterQueryDto = {}) {
    return this.list({ traveller: user }, filters);
  }

  async toApprove(user: User, filters: TravelFilterQueryDto = {}) {
    return this.list({ approver: user }, filters);
  }

  async all(filters: TravelFilterQueryDto = {}) {
    return this.list({}, filters);
  }

  async findOne(user: User, id: number) {
    const request = await this.load(user, id);
    const signOffs = await this.em.find(TravelSignOff, { request }, { orderBy: { date: 'asc', time: 'asc', id: 'asc' } });
    return { ...serializeTravelRequest(request), signOffs: signOffs.map(serializeTravelSignOff) };
  }

  /** The traveller records arriving at or leaving a destination, signed by the appointed authority there. */
  async addSignOff(user: User, id: number, dto: CreateTravelSignOffDto) {
    const request = await this.load(user, id);
    if (request.traveller.id !== user.id) throw new ForbiddenException('Only the traveller can record a sign-off');
    if (request.status !== 'approved') throw new BadRequestException('Sign-offs can only be recorded once the trip is approved');
    if (dto.date < request.departureDate) throw new BadRequestException(`The ${dto.kind} cannot be before the trip's departure date`);
    const hasLocation = dto.latitude != null && dto.longitude != null;
    const locationName = hasLocation ? await this.geocoding.placeName(dto.latitude!, dto.longitude!) : null;
    const signOff = this.em.create(TravelSignOff, {
      request,
      kind: dto.kind,
      place: dto.place.trim(),
      date: dto.date,
      time: dto.time,
      authorityName: dto.authorityName.trim(),
      authorityPhone: dto.authorityPhone.trim(),
      signature: dto.signature,
      latitude: hasLocation ? dto.latitude : null,
      longitude: hasLocation ? dto.longitude : null,
      accuracy: hasLocation ? (dto.accuracy ?? null) : null,
      locationName,
    });
    await this.em.flush();
    return serializeTravelSignOff(signOff);
  }

  async create(user: User, dto: CreateTravelRequestDto) {
    const manager = await this.lineManager(user);
    const request = this.em.create(TravelRequest, { traveller: user, approver: manager, ...this.fields(dto) });
    await this.em.flush();
    await this.mail.send(travelRequestEmail(manager.email, manager.name, user.name, this.summary(request), this.link(request)));
    return serializeTravelRequest(request);
  }

  /** The traveller edits a request their manager sent back, and it goes to their current manager again. */
  async resubmit(user: User, id: number, dto: CreateTravelRequestDto) {
    const request = await this.load(user, id);
    if (request.traveller.id !== user.id) throw new ForbiddenException('Only the traveller can edit this request');
    if (request.status !== 'returned') throw new BadRequestException('Only a request that was sent back can be edited');
    const manager = await this.lineManager(user);
    Object.assign(request, this.fields(dto), { approver: manager, status: 'pending' });
    await this.em.flush();
    await this.mail.send(travelRequestEmail(manager.email, manager.name, user.name, this.summary(request), this.link(request), true));
    return serializeTravelRequest(request);
  }

  async sendBack(user: User, id: number, comment: string) {
    const request = await this.load(user, id);
    if (request.approver.id !== user.id) throw new ForbiddenException('Only the traveller’s manager can send this request back');
    this.assertPending(request);
    request.status = 'returned';
    request.returnComment = comment.trim();
    request.returnedAt = new Date();
    await this.em.flush();
    const { traveller } = request;
    await this.mail.send(travelReturnedEmail(traveller.email, traveller.name, user.name, request.returnComment, this.summary(request), this.link(request)));
    return serializeTravelRequest(request);
  }

  private async lineManager(user: User) {
    if (!user.manager) {
      throw new BadRequestException('You have no line manager set, so there is nobody to approve your request. Ask an administrator to set one.');
    }
    return this.em.findOneOrFail(User, user.manager.id);
  }

  private fields(dto: CreateTravelRequestDto) {
    if (`${dto.returnDate} ${dto.returnTime}` <= `${dto.departureDate} ${dto.departureTime}`) {
      throw new BadRequestException('The return must be after the departure');
    }
    return {
      destination: dto.destination.trim(),
      purpose: dto.purpose.trim(),
      departureDate: dto.departureDate,
      departureTime: dto.departureTime,
      returnDate: dto.returnDate,
      returnTime: dto.returnTime,
      ...Object.fromEntries(CODE_FIELDS.map((field) => [field, dto[field]?.trim() || null])),
      comments: dto.comments?.trim() || null,
    };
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
    if (request.status !== 'returned') this.assertPending(request);
    request.status = 'cancelled';
    await this.em.flush();
    return serializeTravelRequest(request);
  }

  private async list(scope: Partial<Record<'traveller' | 'approver', User>>, filters: TravelFilterQueryDto = {}) {
    const where: FilterQuery<TravelRequest> = { ...scope };
    if (filters.travellerId) where.traveller = filters.travellerId;
    const destination = filters.destination?.trim();
    if (destination) where.destination = { $like: `%${destination}%` };
    const search = searchConditions(filters.q, ['destination', 'purpose', 'traveller.name', 'approver.name']);
    if (search) where.$or = search;
    if (filters.createdOn) {
      // Kigali is UTC+2 all year.
      const start = new Date(`${filters.createdOn}T00:00:00+02:00`);
      where.createdAt = { $gte: start, $lt: new Date(start.getTime() + 86_400_000) };
    }
    const requests = await this.em.find(TravelRequest, where, { populate: ['traveller', 'approver'], orderBy: ORDER });
    return requests.map(serializeTravelRequest);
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
    if (request.status !== 'pending') {
      throw new BadRequestException(request.status === 'returned' ? 'This request was sent back to the traveller' : `This request has already been ${request.status}`);
    }
  }

  private summary(request: TravelRequest) {
    const dates = request.departureDate === request.returnDate ? request.departureDate : `${request.departureDate} to ${request.returnDate}`;
    return `${request.destination}, ${dates}`;
  }

  private link(request: TravelRequest) {
    return `${(this.config.get<string>('APP_URL') ?? 'http://localhost:3000').replace(/\/$/, '')}/travel/${request.id}`;
  }
}
