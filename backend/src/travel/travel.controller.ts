import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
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
  CreateTravelRequestDto,
  CreateTravelSignOffDto,
  TravelDecisionDto,
  TravelFilterQueryDto,
  PlaceNameDto,
  PlaceQueryDto,
  TravelRequestDetailDto,
  TravelRequestDto,
  TravelReturnDto,
  TravelSignOffDto,
} from './travel.dto.js';
import { TravelService } from './travel.service.js';

@ApiTags('Travel requests')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not signed in' })
@Controller('travel-requests')
@UseGuards(AuthGuard)
export class TravelController {
  constructor(private readonly travel: TravelService) {}

  @Get('mine')
  @ApiOperation({ summary: "The signed-in user's own travel requests, newest first, optionally searched or filtered" })
  @ApiOkResponse({ type: [TravelRequestDto] })
  mine(@CurrentUser() user: User, @Query() filters: TravelFilterQueryDto) {
    return this.travel.mine(user, filters);
  }

  @Get('approvals')
  @ApiOperation({ summary: 'Travel requests the signed-in user approves as line manager, newest first, optionally searched or filtered' })
  @ApiOkResponse({ type: [TravelRequestDto] })
  approvals(@CurrentUser() user: User, @Query() filters: TravelFilterQueryDto) {
    return this.travel.toApprove(user, filters);
  }

  @Get()
  @Roles(['admin'])
  @ApiOperation({ summary: 'Every travel request, newest first, optionally searched or filtered (admins only)' })
  @ApiOkResponse({ type: [TravelRequestDto] })
  @ApiForbiddenResponse({ description: 'Admin role required' })
  all(@Query() filters: TravelFilterQueryDto) {
    return this.travel.all(filters);
  }

  @Get('places/name')
  @ApiOperation({
    summary: 'Name the place at a GPS position (nearest landmark or address)',
    description: 'Looked up from OpenStreetMap, so sign-off forms can show where a signature is being taken.',
  })
  @ApiOkResponse({ type: PlaceNameDto })
  placeName(@Query() query: PlaceQueryDto) {
    return this.travel.placeName(query.latitude, query.longitude);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One travel request with its signed arrivals and departures (its traveller, approver or an admin)' })
  @ApiOkResponse({ type: TravelRequestDetailDto })
  @ApiForbiddenResponse({ description: 'Not the traveller, approver or an admin' })
  @ApiNotFoundResponse()
  findOne(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.travel.findOne(user, id);
  }

  @Post()
  @ApiOperation({ summary: "Submit a travel authorization request to the signed-in user's line manager" })
  @ApiCreatedResponse({ type: TravelRequestDto })
  @ApiBadRequestResponse({ description: 'Invalid dates, or no line manager is set' })
  create(@CurrentUser() user: User, @Body() dto: CreateTravelRequestDto) {
    return this.travel.create(user, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit a request that was sent back and resubmit it to your line manager (its traveller only)' })
  @ApiOkResponse({ type: TravelRequestDto })
  @ApiForbiddenResponse({ description: 'Not the traveller' })
  @ApiBadRequestResponse({ description: 'Not sent back, invalid dates, or no line manager is set' })
  resubmit(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number, @Body() dto: CreateTravelRequestDto) {
    return this.travel.resubmit(user, id, dto);
  }

  @Post(':id/send-back')
  @HttpCode(200)
  @ApiOperation({ summary: 'Send a pending request back to the traveller to edit, with a comment (its approver only)' })
  @ApiOkResponse({ type: TravelRequestDto })
  @ApiForbiddenResponse({ description: 'Not the approver' })
  @ApiBadRequestResponse({ description: 'Request is no longer pending, or no comment given' })
  sendBack(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number, @Body() dto: TravelReturnDto) {
    return this.travel.sendBack(user, id, dto.comment);
  }

  @Post(':id/approve')
  @HttpCode(200)
  @ApiOperation({ summary: 'Approve a pending request (its approver only)' })
  @ApiOkResponse({ type: TravelRequestDto })
  @ApiForbiddenResponse({ description: 'Not the approver' })
  @ApiBadRequestResponse({ description: 'Request is no longer pending' })
  approve(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number, @Body() dto: TravelDecisionDto) {
    return this.travel.decide(user, id, true, dto.comment);
  }

  @Post(':id/reject')
  @HttpCode(200)
  @ApiOperation({ summary: 'Reject a pending request (its approver only)' })
  @ApiOkResponse({ type: TravelRequestDto })
  @ApiForbiddenResponse({ description: 'Not the approver' })
  @ApiBadRequestResponse({ description: 'Request is no longer pending' })
  reject(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number, @Body() dto: TravelDecisionDto) {
    return this.travel.decide(user, id, false, dto.comment);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Withdraw a pending or sent-back request (its traveller only)' })
  @ApiOkResponse({ type: TravelRequestDto })
  @ApiForbiddenResponse({ description: 'Not the traveller' })
  @ApiBadRequestResponse({ description: 'Request is no longer pending' })
  cancel(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.travel.cancel(user, id);
  }

  @Post(':id/sign-offs')
  @ApiOperation({
    summary: 'Record arriving at or leaving a destination of an approved trip (its traveller only)',
    description: 'Signed by the appointed authority there. The GPS position is where the signature was taken, if the device shared it.',
  })
  @ApiCreatedResponse({ type: TravelSignOffDto })
  @ApiForbiddenResponse({ description: 'Not the traveller' })
  @ApiBadRequestResponse({ description: 'Request not approved, invalid fields or missing signature' })
  addSignOff(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number, @Body() dto: CreateTravelSignOffDto) {
    return this.travel.addSignOff(user, id, dto);
  }
}
