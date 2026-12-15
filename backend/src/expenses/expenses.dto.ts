import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ISO_DATE } from '../common/date.util.js';
import { EXPENSE_ACTIONS, EXPENSE_KINDS, EXPENSE_STATUSES, type ExpenseAction, type ExpenseKind, type ExpenseStatus } from '../entities/index.js';
import { TravelRequestDto } from '../travel/travel.dto.js';
import { StaffRefDto } from '../users/users.dto.js';

/** Longest trip an expense request can cover. */
export const MAX_EXPENSE_DAYS = 60;
const MAX_RATE = 10_000_000;

export class MealRatesDto {
  @ApiProperty({ example: 5000, description: 'RWF per breakfast' }) @IsInt() @Min(0) @Max(MAX_RATE) breakfast: number;
  @ApiProperty({ example: 10000, description: 'RWF per lunch' }) @IsInt() @Min(0) @Max(MAX_RATE) lunch: number;
  @ApiProperty({ example: 10000, description: 'RWF per dinner' }) @IsInt() @Min(0) @Max(MAX_RATE) dinner: number;
}

export class FundCodeDto {
  @ApiProperty({ example: 'CA792', description: 'The fund code written on travel requests: a project code, or one typed in by an admin' }) code: string;
  @ApiProperty({ type: Number, nullable: true, description: 'The project, when the fund code is a project code' }) projectId: number | null;
  @ApiProperty({ type: String, nullable: true, example: 'SERVE PROJECT', description: 'Project name, null for a typed-in code' }) name: string | null;
  @ApiProperty({ description: 'False when the project is archived' }) isActive: boolean;
  @ApiProperty({ type: StaffRefDto, nullable: true, description: 'Approves expense requests charged to this fund code' })
  manager: StaffRefDto | null;
}

export class AssignFundManagerDto {
  @ApiProperty({ example: 'CA792', description: 'A project code, or any other fund code; matched upper-case without spaces' })
  @IsString()
  @MinLength(1, { message: 'Choose or type a fund code' })
  @MaxLength(40)
  @Matches(/^[A-Za-z0-9 ._/-]+$/, { message: 'A fund code can only contain letters, numbers, spaces and . _ / -' })
  code: string;

  @ApiProperty({ example: 2, description: 'User who approves expense requests charged to this fund code' })
  @IsInt()
  managerId: number;
}

export class ExpenseDayDto {
  @ApiProperty({ example: '2026-12-14' }) @Matches(ISO_DATE, { message: 'date must be in YYYY-MM-DD format' }) date: string;
  @ApiProperty() @IsBoolean() breakfast: boolean;
  @ApiProperty() @IsBoolean() lunch: boolean;
  @ApiProperty() @IsBoolean() dinner: boolean;
}

class ExpenseActorDto {
  @ApiProperty() id: number;
  @ApiProperty() name: string;
}

export class ExpenseEventDto {
  @ApiProperty({ enum: EXPENSE_ACTIONS }) action: ExpenseAction;
  @ApiProperty({ type: ExpenseActorDto }) by: ExpenseActorDto;
  @ApiProperty({ example: '2026-12-14T09:30:00.000Z' }) at: string;
  @ApiProperty({ type: String, nullable: true }) comment: string | null;
}

export class ExpenseRequestDto {
  @ApiProperty() id: number;
  @ApiProperty({ enum: EXPENSE_KINDS, description: 'advance (before or during the trip) or reimbursement (after it)' }) kind: ExpenseKind;
  @ApiProperty({ type: TravelRequestDto, description: 'The approved trip, with the accounting codes' }) travel: TravelRequestDto;
  @ApiProperty({ type: StaffRefDto }) requester: StaffRefDto;
  @ApiProperty({ type: StaffRefDto, description: 'Manager of the fund code, who approves or rejects' }) approver: StaffRefDto;
  @ApiProperty({ example: 'CA792' }) fundCode: string;
  @ApiProperty({ type: [ExpenseDayDto], description: 'Every day of the trip, with the meals asked for' }) days: ExpenseDayDto[];
  @ApiProperty({ type: MealRatesDto, description: 'Rates in force when the request was submitted' }) rates: MealRatesDto;
  @ApiProperty({ example: 50000, description: 'RWF' }) total: number;
  @ApiProperty({
    enum: EXPENSE_STATUSES,
    description: 'checking: waiting for a controller; pending: checked, waiting for the fund code manager; returned: sent back to the requester to edit',
  })
  status: ExpenseStatus;
  @ApiProperty({ type: StaffRefDto, nullable: true, description: 'Controller who checked it against the policy' }) checkedBy: StaffRefDto | null;
  @ApiProperty({ type: Date, nullable: true }) checkedAt: Date | null;
  @ApiProperty({ type: [ExpenseEventDto], description: 'Every step so far, oldest first' }) history: ExpenseEventDto[];
  @ApiProperty({ type: String, nullable: true }) decisionComment: string | null;
  @ApiProperty({ type: Date, nullable: true }) decidedAt: Date | null;
  @ApiProperty() createdAt: Date;
}

export class ExpenseDraftDto {
  @ApiProperty({ type: TravelRequestDto }) travel: TravelRequestDto;
  @ApiProperty({ type: [String], example: ['2026-12-14', '2026-12-15'], description: 'Each day from departure to return' }) dates: string[];
  @ApiProperty({ type: MealRatesDto }) rates: MealRatesDto;
  @ApiProperty({ enum: EXPENSE_KINDS, description: 'advance until the arrival is signed; reimbursement once the arrival and departure are signed' }) kind: ExpenseKind;
  @ApiProperty({ type: StaffRefDto, nullable: true, description: 'Who the request would go to' }) approver: StaffRefDto | null;
  @ApiProperty({ type: String, nullable: true, description: 'Why the request cannot be submitted, if so' }) blocker: string | null;
}

export class DraftQueryDto {
  @ApiProperty({ description: 'Approved travel request id' }) @Type(() => Number) @IsInt() travelId: number;
}

export class UpdateExpenseDaysDto {
  @ApiProperty({ type: [ExpenseDayDto] })
  @ValidateNested({ each: true })
  @Type(() => ExpenseDayDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_EXPENSE_DAYS)
  days: ExpenseDayDto[];
}

export class CreateExpenseRequestDto {
  @ApiProperty({ description: 'Approved travel request id' }) @IsInt() travelId: number;

  @ApiProperty({ type: [ExpenseDayDto] })
  @ValidateNested({ each: true })
  @Type(() => ExpenseDayDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_EXPENSE_DAYS)
  days: ExpenseDayDto[];
}

export class ExpenseReturnDto {
  @ApiProperty({ example: 'Lunch on 8 Dec was provided by the workshop; please untick it.', description: 'What the requester should change' })
  @IsString({ message: 'Add a comment saying what to change' })
  @MinLength(1, { message: 'Add a comment saying what to change' })
  @MaxLength(1000)
  comment: string;
}

export class ExpenseDecisionDto {
  @ApiPropertyOptional({ example: 'Approved. Collect the cash from finance.' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  comment?: string;
}
