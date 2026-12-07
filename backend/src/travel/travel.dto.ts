import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { ISO_DATE } from '../common/date.util.js';
import { TRAVEL_STATUSES, type TravelStatus } from '../entities/index.js';
import { StaffRefDto } from '../users/users.dto.js';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export class TravelRequestDto {
  @ApiProperty() id: number;
  @ApiProperty({ type: StaffRefDto }) traveller: StaffRefDto;
  @ApiProperty({ type: StaffRefDto, description: "The traveller's manager, who approves or rejects" }) approver: StaffRefDto;
  @ApiProperty() destination: string;
  @ApiProperty() purpose: string;
  @ApiProperty({ example: '2026-12-14' }) departureDate: string;
  @ApiProperty({ type: String, nullable: true, example: '07:00' }) departureTime: string | null;
  @ApiProperty({ example: '2026-12-16' }) returnDate: string;
  @ApiProperty({ type: String, nullable: true, example: '18:00' }) returnTime: string | null;
  @ApiProperty({ type: String, nullable: true, example: 'RWA01' }) businessUnit: string | null;
  @ApiProperty({ type: String, nullable: true, example: '542200' }) account: string | null;
  @ApiProperty({ type: String, nullable: true, example: 'RW 0001' }) deptId: string | null;
  @ApiProperty({ type: String, nullable: true, example: 'CA792' }) fundCode: string | null;
  @ApiProperty({ type: String, nullable: true, example: 'CCANRW0012' }) projectId: string | null;
  @ApiProperty({ type: String, nullable: true, example: '3.8' }) activityId: string | null;
  @ApiProperty({ type: String, nullable: true }) sourceType: string | null;
  @ApiProperty({ type: String, nullable: true }) category: string | null;
  @ApiProperty({ type: String, nullable: true }) comments: string | null;
  @ApiProperty({ enum: TRAVEL_STATUSES }) status: TravelStatus;
  @ApiProperty({ type: String, nullable: true, description: "Manager's note when approving or rejecting" }) decisionComment: string | null;
  @ApiProperty({ type: Date, nullable: true }) decidedAt: Date | null;
  @ApiProperty() createdAt: Date;
}

const code = (example: string, description: string) => ApiPropertyOptional({ example, description });

export class CreateTravelRequestDto {
  @ApiProperty({ example: 'Nyamagabe District' })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  destination: string;

  @ApiProperty({ example: 'Supervise business skills training for women entrepreneurs' })
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  purpose: string;

  @ApiProperty({ example: '2026-12-14' })
  @Matches(ISO_DATE, { message: 'departureDate must be in YYYY-MM-DD format' })
  departureDate: string;

  @ApiPropertyOptional({ example: '07:00' })
  @IsOptional()
  @Matches(TIME, { message: 'departureTime must be in HH:mm format' })
  departureTime?: string;

  @ApiProperty({ example: '2026-12-16' })
  @Matches(ISO_DATE, { message: 'returnDate must be in YYYY-MM-DD format' })
  returnDate: string;

  @ApiPropertyOptional({ example: '18:00' })
  @IsOptional()
  @Matches(TIME, { message: 'returnTime must be in HH:mm format' })
  returnTime?: string;

  @code('RWA01', 'Business Unit (Country Office or CI HQ Office)') @IsOptional() @IsString() @MaxLength(40) businessUnit?: string;
  @code('542200', 'Account (Pamodzi Account)') @IsOptional() @IsString() @MaxLength(40) account?: string;
  @code('RW 0001', 'Dept ID (Main office / Sub-office)') @IsOptional() @IsString() @MaxLength(40) deptId?: string;
  @code('CA792', 'Fund Code (Agreement or Award Number)') @IsOptional() @IsString() @MaxLength(40) fundCode?: string;
  @code('CCANRW0012', 'Project ID (Pamodzi Projects)') @IsOptional() @IsString() @MaxLength(40) projectId?: string;
  @code('3.8', 'Activity ID (Budget Line Item)') @IsOptional() @IsString() @MaxLength(40) activityId?: string;
  @code('', 'Source Type (CARE Activity or Task)') @IsOptional() @IsString() @MaxLength(40) sourceType?: string;
  @code('', 'Category (Sub-Analysis, Employee ID, etc.)') @IsOptional() @IsString() @MaxLength(40) category?: string;

  @ApiPropertyOptional({ example: 'Travelling with the CARE vehicle RAB 123A.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comments?: string;
}

export class TravelDecisionDto {
  @ApiPropertyOptional({ example: 'Approved. Please share the mission report on return.' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}
