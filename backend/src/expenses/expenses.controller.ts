import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Put, Query, Res, UseGuards } from '@nestjs/common';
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
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { CurrentUser } from '../common/current-user.decorator.js';
import { Roles } from '../common/roles.decorator.js';
import { SearchQueryDto } from '../common/search.js';
import type { User } from '../entities/index.js';
import {
  AssignFundManagerDto,
  ExpenseDecisionDto,
  ExpenseDraftDto,
  ExpenseRequestDto,
  ExpenseReturnDto,
  UpdateExpenseDaysDto,
  CreateExpenseRequestDto,
  DraftQueryDto,
  FundCodeDto,
  MealRatesDto,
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
  @ApiOperation({ summary: 'Amount (RWF) paid per breakfast, lunch and dinner in travel advances and reimbursement claims' })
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
  @ApiOperation({ summary: 'Every project code (used as the fund code) and who approves expenses charged to it (admins only)' })
  @ApiOkResponse({ type: [FundCodeDto] })
  findAll() {
    return this.expenses.fundCodes();
  }

  @Put(':projectId/manager')
  @ApiOperation({ summary: "Assign or change the manager of a project's fund code (admins only). Pending expense requests keep their approver." })
  @ApiOkResponse({ type: FundCodeDto })
  @ApiBadRequestResponse({ description: 'The manager is not an active user' })
  @ApiNotFoundResponse({ description: 'Project not found' })
  assign(@Param('projectId', ParseIntPipe) projectId: number, @Body() dto: AssignFundManagerDto) {
    return this.expenses.assignFundManager(projectId, dto);
  }

  @Delete(':projectId/manager')
  @HttpCode(204)
  @ApiOperation({ summary: "Remove the manager from a project's fund code (admins only). Existing expense requests are kept." })
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'Project not found' })
  unassign(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.expenses.removeFundManager(projectId);
  }
}

@ApiTags('Expenses: advances and reimbursement claims')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not signed in' })
@Controller('expense-requests')
@UseGuards(AuthGuard)
export class ExpenseRequestsController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get('mine')
  @ApiOperation({ summary: "The signed-in user's expense requests, newest first, optionally searched" })
  @ApiOkResponse({ type: [ExpenseRequestDto] })
  mine(@CurrentUser() user: User, @Query() { q }: SearchQueryDto) {
    return this.expenses.mine(user, q);
  }

  @Get('approvals')
  @ApiOperation({ summary: 'Expense requests on fund codes the signed-in user manages, newest first, optionally searched' })
  @ApiOkResponse({ type: [ExpenseRequestDto] })
  approvals(@CurrentUser() user: User, @Query() { q }: SearchQueryDto) {
    return this.expenses.toApprove(user, q);
  }

  @Get('checks')
  @ApiOperation({ summary: 'Requests waiting for a controller, and those the signed-in controller has checked, newest first, optionally searched' })
  @ApiOkResponse({ type: [ExpenseRequestDto] })
  @ApiForbiddenResponse({ description: 'Not an expense controller' })
  checks(@CurrentUser() user: User, @Query() { q }: SearchQueryDto) {
    return this.expenses.toCheck(user, q);
  }

  @Get('ready-for-finance')
  @ApiOperation({ summary: 'Every checked and approved request, ready for its finance pack, newest first, optionally searched (controllers and admins)' })
  @ApiOkResponse({ type: [ExpenseRequestDto] })
  @ApiForbiddenResponse({ description: 'Not an expense controller or admin' })
  readyForFinance(@CurrentUser() user: User, @Query() { q }: SearchQueryDto) {
    return this.expenses.readyForFinance(user, q);
  }

  @Get('draft')
  @ApiOperation({ summary: 'Prepare a new expense request for an approved trip: its days, the meal rates, its kind, and why it cannot be sent, if so' })
  @ApiOkResponse({ type: ExpenseDraftDto })
  @ApiNotFoundResponse({ description: 'Not your trip' })
  @ApiBadRequestResponse({ description: 'The trip is not approved' })
  draft(@CurrentUser() user: User, @Query() query: DraftQueryDto) {
    return this.expenses.draft(user, query.travelId);
  }

  @Get('fund-codes')
  @ApiOperation({ summary: 'Fund codes the signed-in user can charge an expense request to, with the manager who would approve it' })
  @ApiOkResponse({ type: [FundCodeDto] })
  fundCodes(@CurrentUser() user: User) {
    return this.expenses.selectableFundCodes(user);
  }

  @Get()
  @Roles(['admin'])
  @ApiOperation({ summary: 'Every expense request, newest first, optionally searched (admins only)' })
  @ApiOkResponse({ type: [ExpenseRequestDto] })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  all(@Query() { q }: SearchQueryDto) {
    return this.expenses.all(q);
  }

  @Get(':id/finance-pack')
  @ApiOperation({
    summary: 'Download the finance pack: the travel authorization and the expense form in one PDF',
    description: 'Only once the request has been checked against the policy and approved. Same people as viewing the request.',
  })
  @ApiProduces('application/pdf')
  @ApiOkResponse({ description: 'PDF file', schema: { type: 'string', format: 'binary' } })
  @ApiBadRequestResponse({ description: 'Not checked and approved yet' })
  @ApiForbiddenResponse()
  @ApiNotFoundResponse()
  async financePack(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number, @Res() res: Response) {
    const doc = await this.expenses.financePack(user, id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="expense-${id}-finance-pack.pdf"`);
    doc.pipe(res);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One expense request (its requester, fund code manager, a controller or an admin)' })
  @ApiOkResponse({ type: ExpenseRequestDto })
  @ApiForbiddenResponse()
  @ApiNotFoundResponse()
  findOne(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.expenses.findOne(user, id);
  }

  @Post()
  @ApiOperation({ summary: "Ask for meal money on an approved trip: an advance until its arrival is signed, a reimbursement claim once its arrival and departure are signed. A controller checks it, then the manager of the chosen fund code approves it." })
  @ApiCreatedResponse({ type: ExpenseRequestDto })
  @ApiBadRequestResponse({ description: 'Trip not approved, fund code has no manager, no meals ticked or rates not set' })
  @ApiConflictResponse({ description: 'The trip already has a pending or approved advance or claim' })
  create(@CurrentUser() user: User, @Body() dto: CreateExpenseRequestDto) {
    return this.expenses.create(user, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit the meals and fund code of a request that was sent back and resubmit it to the controllers (its requester only)' })
  @ApiOkResponse({ type: ExpenseRequestDto })
  @ApiForbiddenResponse({ description: 'Not the requester' })
  @ApiBadRequestResponse({ description: 'Not sent back, no meals ticked or a date outside the trip' })
  update(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateExpenseDaysDto) {
    return this.expenses.resubmit(user, id, dto);
  }

  @Post(':id/check')
  @HttpCode(200)
  @ApiOperation({ summary: 'Confirm the request matches the policy and send it to the fund code manager (expense controllers only)' })
  @ApiOkResponse({ type: ExpenseRequestDto })
  @ApiForbiddenResponse({ description: 'Not an expense controller, or your own request' })
  @ApiBadRequestResponse({ description: 'Not waiting for a check' })
  check(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number, @Body() dto: ExpenseDecisionDto) {
    return this.expenses.check(user, id, dto.comment);
  }

  @Post(':id/send-back')
  @HttpCode(200)
  @ApiOperation({ summary: 'Send the request back to the requester to edit, with a comment (a controller while checking, or the fund code manager while pending)' })
  @ApiOkResponse({ type: ExpenseRequestDto })
  @ApiForbiddenResponse({ description: 'Not allowed to send it back at this step' })
  @ApiBadRequestResponse({ description: 'Already decided' })
  sendBack(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number, @Body() dto: ExpenseReturnDto) {
    return this.expenses.sendBack(user, id, dto.comment);
  }

  @Post(':id/approve')
  @HttpCode(200)
  @ApiOperation({ summary: 'Approve a checked request (the fund code manager only)' })
  @ApiOkResponse({ type: ExpenseRequestDto })
  @ApiForbiddenResponse({ description: 'Not the fund code manager' })
  @ApiBadRequestResponse({ description: 'No longer pending' })
  approve(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number, @Body() dto: ExpenseDecisionDto) {
    return this.expenses.decide(user, id, true, dto.comment);
  }

  @Post(':id/reject')
  @HttpCode(200)
  @ApiOperation({ summary: 'Reject a checked request (the fund code manager only)' })
  @ApiOkResponse({ type: ExpenseRequestDto })
  @ApiForbiddenResponse({ description: 'Not the fund code manager' })
  @ApiBadRequestResponse({ description: 'No longer pending' })
  reject(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number, @Body() dto: ExpenseDecisionDto) {
    return this.expenses.decide(user, id, false, dto.comment);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Withdraw a request that is not decided yet (its requester only)' })
  @ApiOkResponse({ type: ExpenseRequestDto })
  @ApiForbiddenResponse({ description: 'Not the requester' })
  @ApiBadRequestResponse({ description: 'Already decided' })
  cancel(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.expenses.cancel(user, id);
  }
}
