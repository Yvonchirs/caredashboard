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
import { ADVANCE_STATUSES, type AdvanceStatus } from '../entities/index.js';
import { TravelRequestDto } from '../travel/travel.dto.js';
import { StaffRefDto } from '../users/users.dto.js';

/** Longest trip an advance can cover. */
export const MAX_ADVANCE_DAYS = 60;
const MAX_RATE = 10_000_000;

export class MealRatesDto {
  @ApiProperty({ example: 5000, description: 'RWF per breakfast' }) @IsInt() @Min(0) @Max(MAX_RATE) breakfast: number;
  @ApiProperty({ example: 10000, description: 'RWF per lunch' }) @IsInt() @Min(0) @Max(MAX_RATE) lunch: number;
  @ApiProperty({ example: 10000, description: 'RWF per dinner' }) @IsInt() @Min(0) @Max(MAX_RATE) dinner: number;
}

export class FundCodeDto {
  @ApiProperty() id: number;
  @ApiProperty({ example: 'CA792' }) code: string;
  @ApiProperty({ type: String, nullable: true, example: 'Women’s economic empowerment award' }) name: string | null;
  @ApiProperty({ type: StaffRefDto, nullable: true, description: 'Approves advances charged to this fund code' })
  manager: StaffRefDto | null;
}

export class SaveFundCodeDto {
  @ApiProperty({ example: 'CA792' })
  @IsString()
  @Matches(/^[A-Za-z0-9\s\-/.]{2,40}$/, { message: 'Use 2–40 letters, numbers, spaces or - / .' })
  code: string;

  @ApiPropertyOptional({ example: 'Women’s economic empowerment award' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  name?: string;

  @ApiProperty({ example: 2, description: 'User who approves advances for this fund code' })
  @IsInt()
  managerId: number;
}

export class AdvanceDayDto {
  @ApiProperty({ example: '2026-12-14' }) @Matches(ISO_DATE, { message: 'date must be in YYYY-MM-DD format' }) date: string;
  @ApiProperty() @IsBoolean() breakfast: boolean;
  @ApiProperty() @IsBoolean() lunch: boolean;
  @ApiProperty() @IsBoolean() dinner: boolean;
}

export class AdvanceRequestDto {
  @ApiProperty() id: number;
  @ApiProperty({ type: TravelRequestDto, description: 'The approved trip, with the accounting codes' }) travel: TravelRequestDto;
  @ApiProperty({ type: StaffRefDto }) requester: StaffRefDto;
  @ApiProperty({ type: StaffRefDto, description: 'Manager of the fund code, who approves or rejects' }) approver: StaffRefDto;
  @ApiProperty({ example: 'CA792' }) fundCode: string;
  @ApiProperty({ type: [AdvanceDayDto], description: 'Every day of the trip, with the meals asked for' }) days: AdvanceDayDto[];
  @ApiProperty({ type: MealRatesDto, description: 'Rates in force when the request was submitted' }) rates: MealRatesDto;
  @ApiProperty({ example: 50000, description: 'RWF' }) total: number;
  @ApiProperty({ enum: ADVANCE_STATUSES }) status: AdvanceStatus;
  @ApiProperty({ type: String, nullable: true }) decisionComment: string | null;
  @ApiProperty({ type: Date, nullable: true }) decidedAt: Date | null;
  @ApiProperty() createdAt: Date;
}

export class AdvanceDraftDto {
  @ApiProperty({ type: TravelRequestDto }) travel: TravelRequestDto;
  @ApiProperty({ type: [String], example: ['2026-12-14', '2026-12-15'], description: 'Each day from departure to return' }) dates: string[];
  @ApiProperty({ type: MealRatesDto }) rates: MealRatesDto;
  @ApiProperty({ type: StaffRefDto, nullable: true, description: 'Who the request would go to' }) approver: StaffRefDto | null;
  @ApiProperty({ type: String, nullable: true, description: 'Why an advance cannot be requested yet, if so' }) blocker: string | null;
}

export class DraftQueryDto {
  @ApiProperty({ description: 'Approved travel request id' }) @Type(() => Number) @IsInt() travelId: number;
}

export class CreateAdvanceRequestDto {
  @ApiProperty({ description: 'Approved travel request id' }) @IsInt() travelId: number;

  @ApiProperty({ type: [AdvanceDayDto] })
  @ValidateNested({ each: true })
  @Type(() => AdvanceDayDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_ADVANCE_DAYS)
  days: AdvanceDayDto[];
}

export class AdvanceDecisionDto {
  @ApiPropertyOptional({ example: 'Approved. Collect the cash from finance.' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  comment?: string;
}
