import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../common/current-user.decorator.js';
import { Roles } from '../common/roles.decorator.js';
import type { User } from '../entities/index.js';
import {
  AdvanceDecisionDto,
  AdvanceDraftDto,
  AdvanceRequestDto,
  CreateAdvanceRequestDto,
  DraftQueryDto,
  FundCodeDto,
  MealRatesDto,
  SaveFundCodeDto,
} from './expenses.dto.js';
import { ExpensesService } from './expenses.service.js';

@ApiTags('Expenses: meal rates')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not signed in' })
@Controller('meal-rates')
@UseGuards(AuthGuard)
export class MealRatesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get()
  @ApiOperation({ summary: 'Amount (RWF) paid per breakfast, lunch and dinner in travel advances' })
  @ApiOkResponse({ type: MealRatesDto })
  get() {
    return this.expenses.rates();
  }

  @Put()
  @Roles(['admin'])
  @ApiOperation({ summary: 'Set the meal rates (admins only). Requests already submitted keep their rates.' })
  @ApiOkResponse({ type: MealRatesDto })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  save(@Body() dto: MealRatesDto) {
    return this.expenses.saveRates(dto);
  }
}

@ApiTags('Expenses: fund codes')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not signed in' })
@ApiForbiddenResponse({ description: 'Admin role required' })
@Controller('fund-codes')
@UseGuards(AuthGuard)
@Roles(['admin'])
export class FundCodesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get()
  @ApiOperation({ summary: 'Fund codes and who manages each (admins only)' })
  @ApiOkResponse({ type: [FundCodeDto] })
  findAll() {
    return this.expenses.fundCodes();
  }

  @Post()
  @ApiOperation({ summary: 'Add a fund code and its manager (admins only)' })
  @ApiCreatedResponse({ type: FundCodeDto })
  @ApiConflictResponse({ description: 'The fund code already exists' })
  @ApiBadRequestResponse({ description: 'Invalid code, or the manager is not an active user' })
  create(@Body() dto: SaveFundCodeDto) {
    return this.expenses.createFundCode(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Change a fund code or its manager (admins only). Pending advances keep their approver.' })
  @ApiOkResponse({ type: FundCodeDto })
  @ApiConflictResponse({ description: 'Another fund code already uses that code' })
  @ApiNotFoundResponse()
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: SaveFundCodeDto) {
    return this.expenses.updateFundCode(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove a fund code (admins only). Existing advances are kept.' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.expenses.deleteFundCode(id);
  }
}

@ApiTags('Expenses: advance requests')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not signed in' })
@Controller('advance-requests')
@UseGuards(AuthGuard)
export class AdvanceRequestsController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get('mine')
  @ApiOperation({ summary: "The signed-in user's advance requests, newest first" })
  @ApiOkResponse({ type: [AdvanceRequestDto] })
  mine(@CurrentUser() user: User) {
    return this.expenses.mine(user);
  }

  @Get('approvals')
  @ApiOperation({ summary: 'Advance requests on fund codes the signed-in user manages, newest first' })
  @ApiOkResponse({ type: [AdvanceRequestDto] })
  approvals(@CurrentUser() user: User) {
    return this.expenses.toApprove(user);
  }

  @Get('draft')
  @ApiOperation({ summary: 'Prepare a new advance for an approved trip: its days, the meal rates and who would approve' })
  @ApiOkResponse({ type: AdvanceDraftDto })
  @ApiNotFoundResponse({ description: 'Not your trip' })
  @ApiBadRequestResponse({ description: 'The trip is not approved' })
  draft(@CurrentUser() user: User, @Query() query: DraftQueryDto) {
    return this.expenses.draft(user, query.travelId);
  }

  @Get()
  @Roles(['admin'])
  @ApiOperation({ summary: 'Every advance request, newest first (admins only)' })
  @ApiOkResponse({ type: [AdvanceRequestDto] })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  all() {
    return this.expenses.all();
  }

  @Get(':id')
  @ApiOperation({ summary: 'One advance request (its requester, fund code manager or an admin)' })
  @ApiOkResponse({ type: AdvanceRequestDto })
  @ApiForbiddenResponse()
  @ApiNotFoundResponse()
  findOne(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.expenses.findOne(user, id);
  }

  @Post()
  @ApiOperation({ summary: "Ask for a meal advance on an approved trip; it goes to the trip's fund code manager" })
  @ApiCreatedResponse({ type: AdvanceRequestDto })
  @ApiBadRequestResponse({ description: 'Trip not approved, no fund code manager, no meals ticked or rates not set' })
  @ApiConflictResponse({ description: 'The trip already has a pending or approved advance' })
  create(@CurrentUser() user: User, @Body() dto: CreateAdvanceRequestDto) {
    return this.expenses.create(user, dto);
  }

  @Post(':id/approve')
  @HttpCode(200)
  @ApiOperation({ summary: 'Approve a pending advance (the fund code manager only)' })
  @ApiOkResponse({ type: AdvanceRequestDto })
  @ApiForbiddenResponse({ description: 'Not the fund code manager' })
  @ApiBadRequestResponse({ description: 'No longer pending' })
  approve(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number, @Body() dto: AdvanceDecisionDto) {
    return this.expenses.decide(user, id, true, dto.comment);
  }

  @Post(':id/reject')
  @HttpCode(200)
  @ApiOperation({ summary: 'Reject a pending advance (the fund code manager only)' })
  @ApiOkResponse({ type: AdvanceRequestDto })
  @ApiForbiddenResponse({ description: 'Not the fund code manager' })
  @ApiBadRequestResponse({ description: 'No longer pending' })
  reject(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number, @Body() dto: AdvanceDecisionDto) {
    return this.expenses.decide(user, id, false, dto.comment);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Withdraw a pending advance (its requester only)' })
  @ApiOkResponse({ type: AdvanceRequestDto })
  @ApiForbiddenResponse({ description: 'Not the requester' })
  @ApiBadRequestResponse({ description: 'No longer pending' })
  cancel(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.expenses.cancel(user, id);
  }
}
