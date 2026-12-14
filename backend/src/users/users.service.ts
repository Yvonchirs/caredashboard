import { EntityManager, UniqueConstraintViolationException } from '@mikro-orm/sqlite';
import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { PasswordResetService } from '../auth/password-reset.service.js';
import { generateTemporaryPassword, hashPassword } from '../common/password.util.js';
import { serializeStaffRef, serializeUser } from '../common/serializers.js';
import { Project, User } from '../entities/index.js';
import type { CreateUserDto, UpdateUserDto } from './users.dto.js';

@Injectable()
export class UsersService {
  constructor(
    private readonly em: EntityManager,
    private readonly passwordReset: PasswordResetService,
  ) {}

  async findAll() {
    const users = await this.em.findAll(User, { populate: ['projects', 'manager'], orderBy: { name: 'asc' } });
    return users.map(serializeUser);
  }

  async directory() {
    const users = await this.em.find(User, { isActive: true }, { orderBy: { name: 'asc' } });
    return users.map(serializeStaffRef);
  }

  async create(dto: CreateUserDto) {
    const temporaryPassword = generateTemporaryPassword();
    const user = this.em.create(User, {
      name: dto.name.trim(),
      email: dto.email.toLowerCase(),
      jobTitle: dto.jobTitle?.trim() || null,
      role: dto.role,
      passwordHash: await hashPassword(temporaryPassword),
      mustChangePassword: true,
      canPostNotices: dto.canPostNotices ?? false,
      canSeeWorkStatus: dto.canSeeWorkStatus ?? false,
      isExpenseController: dto.isExpenseController ?? false,
    });
    if (dto.projectIds) user.projects.set(await this.loadProjects(dto.projectIds));
    if (dto.managerId) user.manager = await this.loadManager(dto.managerId);
    await this.flushUnique();
    return { user: serializeUser(user), temporaryPassword, emailSent: await this.passwordReset.sendWelcome(user) };
  }

  async update(actor: User, id: number, dto: UpdateUserDto) {
    const user = await this.em.findOneOrFail(User, id, { populate: ['projects', 'manager'] });
    if (user.id === actor.id && (dto.isActive === false || (dto.role && dto.role !== 'admin'))) {
      throw new BadRequestException('You cannot deactivate or demote your own account');
    }

    if (dto.name !== undefined) user.name = dto.name.trim();
    if (dto.email !== undefined) user.email = dto.email.toLowerCase();
    if (dto.jobTitle !== undefined) user.jobTitle = dto.jobTitle.trim() || null;
    if (dto.role !== undefined) user.role = dto.role;
    if (dto.isActive !== undefined) user.isActive = dto.isActive;
    if (dto.canPostNotices !== undefined) user.canPostNotices = dto.canPostNotices;
    if (dto.canSeeWorkStatus !== undefined) user.canSeeWorkStatus = dto.canSeeWorkStatus;
    if (dto.isExpenseController !== undefined) user.isExpenseController = dto.isExpenseController;
    if (dto.projectIds !== undefined) user.projects.set(await this.loadProjects(dto.projectIds));
    if (dto.managerId !== undefined) {
      if (dto.managerId === user.id) throw new BadRequestException('A user cannot be their own manager');
      user.manager = dto.managerId ? await this.loadManager(dto.managerId) : null;
    }

    await this.flushUnique();
    return serializeUser(user);
  }

  async resetPassword(id: number) {
    const user = await this.em.findOneOrFail(User, id, { populate: ['projects', 'manager'] });
    const temporaryPassword = generateTemporaryPassword();
    user.passwordHash = await hashPassword(temporaryPassword);
    user.mustChangePassword = true;
    await this.em.flush();
    return { user: serializeUser(user), temporaryPassword, emailSent: await this.passwordReset.sendAdminReset(user) };
  }

  private async loadProjects(ids: number[]) {
    const projects = await this.em.find(Project, { id: { $in: ids } });
    if (projects.length !== ids.length) throw new BadRequestException('One or more projects do not exist');
    return projects;
  }

  private async loadManager(id: number) {
    const manager = await this.em.findOne(User, { id, isActive: true });
    if (!manager) throw new BadRequestException('The selected manager does not exist or is inactive');
    return manager;
  }

  private async flushUnique() {
    try {
      await this.em.flush();
    } catch (error) {
      if (error instanceof UniqueConstraintViolationException) {
        throw new ConflictException('A user with this email already exists');
      }
      throw error;
    }
  }
}
