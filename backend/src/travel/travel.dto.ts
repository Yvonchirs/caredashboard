import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsLatitude, IsLongitude, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { ISO_DATE } from '../common/date.util.js';
import { SearchQueryDto } from '../common/search.js';
import { SIGN_OFF_KINDS, TRAVEL_STATUSES, type SignOffKind, type TravelStatus } from '../entities/index.js';
import { StaffRefDto } from '../users/users.dto.js';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const PNG_DATA_URL = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/;

/** Data URLs of signatures are a few tens of KB; this leaves room for large screens. */
export const MAX_SIGNATURE_LENGTH = 400_000;

export class TravelSignOffDto {
  @ApiProperty() id: number;
  @ApiProperty({ enum: SIGN_OFF_KINDS }) kind: SignOffKind;
  @ApiProperty({ example: 'Nyamagabe District office' }) place: string;
  @ApiProperty({ example: '2026-12-14', description: 'Date of arrival or departure' }) date: string;
  @ApiProperty({ example: '10:30' }) time: string;
  @ApiProperty({ example: 'Jeanne Mukamana' }) authorityName: string;
  @ApiProperty({ example: '+250 788 000 000' }) authorityPhone: string;
  @ApiProperty({ description: 'PNG data URL of the signature' }) signature: string;
  @ApiProperty({ type: Number, nullable: true, example: -2.4877 }) latitude: number | null;
  @ApiProperty({ type: Number, nullable: true, example: 29.5743 }) longitude: number | null;
  @ApiProperty({ type: Number, nullable: true, description: 'GPS accuracy in metres' }) accuracy: number | null;
  @ApiProperty({ type: String, nullable: true, example: 'Muhabura integreted polytechnic college, NR18, Muhoza, Musanze District, Northern Province', description: 'Nearest landmark or address at the GPS position (OpenStreetMap)' })
  locationName: string | null;
  @ApiProperty({ description: 'When the signature was recorded' }) createdAt: Date;
}

export class TravelRequestDto {
  @ApiProperty() id: number;
  @ApiProperty({ type: StaffRefDto }) traveller: StaffRefDto;
  @ApiProperty({ type: StaffRefDto, description: "The traveller's manager, who approves or rejects" }) approver: StaffRefDto;
  @ApiProperty() destination: string;
  @ApiProperty() purpose: string;
  @ApiProperty({ example: '2026-12-14' }) departureDate: string;
  @ApiProperty({ type: String, nullable: true, example: '07:00', description: 'Required for new requests' }) departureTime: string | null;
  @ApiProperty({ example: '2026-12-16' }) returnDate: string;
  @ApiProperty({ type: String, nullable: true, example: '18:00', description: 'Required for new requests' }) returnTime: string | null;
  @ApiProperty({ type: String, nullable: true, example: 'RWA01' }) businessUnit: string | null;
  @ApiProperty({ type: String, nullable: true, example: '542200' }) account: string | null;
  @ApiProperty({ type: String, nullable: true, example: 'RW 0001' }) deptId: string | null;
  @ApiProperty({ type: String, nullable: true, example: 'CA792' }) fundCode: string | null;
  @ApiProperty({ type: String, nullable: true, example: 'CCANRW0012' }) projectId: string | null;
  @ApiProperty({ type: String, nullable: true, example: '3.8' }) activityId: string | null;
  @ApiProperty({ type: String, nullable: true }) sourceType: string | null;
  @ApiProperty({ type: String, nullable: true }) category: string | null;
  @ApiProperty({ type: String, nullable: true }) comments: string | null;
  @ApiProperty({ enum: TRAVEL_STATUSES, description: 'returned: sent back to the traveller to edit and resubmit' }) status: TravelStatus;
  @ApiProperty({ type: String, nullable: true, description: 'What the manager asked to change the last time they sent it back' })
  returnComment: string | null;
  @ApiProperty({ type: Date, nullable: true }) returnedAt: Date | null;
  @ApiProperty({ type: String, nullable: true, description: "Manager's note when approving or rejecting" }) decisionComment: string | null;
  @ApiProperty({ type: Date, nullable: true }) decidedAt: Date | null;
  @ApiProperty() createdAt: Date;
}

export class TravelRequestDetailDto extends TravelRequestDto {
  @ApiProperty({ type: [TravelSignOffDto], description: 'Signed arrivals and departures, oldest first' }) signOffs: TravelSignOffDto[];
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

  @ApiProperty({ example: '07:00' })
  @Matches(TIME, { message: 'departureTime must be in HH:mm format' })
  departureTime: string;

  @ApiProperty({ example: '2026-12-16' })
  @Matches(ISO_DATE, { message: 'returnDate must be in YYYY-MM-DD format' })
  returnDate: string;

  @ApiProperty({ example: '18:00' })
  @Matches(TIME, { message: 'returnTime must be in HH:mm format' })
  returnTime: string;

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

export class TravelReturnDto {
  @ApiProperty({ example: 'Please add the project ID and activity ID.', description: 'What the traveller should change' })
  @IsString({ message: 'Add a comment saying what to change' })
  @MinLength(1, { message: 'Add a comment saying what to change' })
  @MaxLength(1000)
  comment: string;
}

export class CreateTravelSignOffDto {
  @ApiProperty({ enum: SIGN_OFF_KINDS })
  @IsIn(SIGN_OFF_KINDS)
  kind: SignOffKind;

  @ApiProperty({ example: 'Nyamagabe District office' })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  place: string;

  @ApiProperty({ example: '2026-12-14' })
  @Matches(ISO_DATE, { message: 'date must be in YYYY-MM-DD format' })
  date: string;

  @ApiProperty({ example: '10:30' })
  @Matches(TIME, { message: 'time must be in HH:mm format' })
  time: string;

  @ApiProperty({ example: 'Jeanne Mukamana', description: 'Appointed authority at the destination' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  authorityName: string;

  @ApiProperty({ example: '+250 788 000 000' })
  @Matches(/^\+?[\d\s()-]{7,20}$/, { message: 'Enter a valid phone number' })
  authorityPhone: string;

  @ApiProperty({ description: 'PNG data URL of the signature (data:image/png;base64,...)' })
  @Matches(PNG_DATA_URL, { message: 'The signature is missing' })
  @MaxLength(MAX_SIGNATURE_LENGTH, { message: 'The signature image is too large' })
  signature: string;

  @ApiPropertyOptional({ example: -2.4877 }) @IsOptional() @IsLatitude() latitude?: number;
  @ApiPropertyOptional({ example: 29.5743 }) @IsOptional() @IsLongitude() longitude?: number;

  @ApiPropertyOptional({ example: 12, description: 'GPS accuracy in metres' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100_000)
  accuracy?: number;
}

export class TravelFilterQueryDto extends SearchQueryDto {
  @ApiPropertyOptional({ description: 'Only requests by this traveller (user id)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  travellerId?: number;

  @ApiPropertyOptional({ example: 'Musanze', description: 'Destination contains this text (case-insensitive)' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  destination?: string;

  @ApiPropertyOptional({ example: '2026-12-07', description: 'Only requests created on this day (Kigali time)' })
  @IsOptional()
  @Matches(ISO_DATE, { message: 'createdOn must be in YYYY-MM-DD format' })
  createdOn?: string;
}

export class PlaceQueryDto {
  @ApiProperty({ example: -1.4997 }) @Type(() => Number) @IsLatitude() latitude: number;
  @ApiProperty({ example: 29.635 }) @Type(() => Number) @IsLongitude() longitude: number;
}

export class PlaceNameDto {
  @ApiProperty({ type: String, nullable: true, description: 'Nearest landmark or address, or null if unknown or the lookup failed' })
  name: string | null;
}
