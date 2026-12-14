import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { USER_ROLES, type UserRole } from '../entities/index.js';

export class ProjectRefDto {
  @ApiProperty() id: number;
  @ApiProperty() name: string;
  @ApiProperty() code: string;
}

export class StaffRefDto {
  @ApiProperty() id: number;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) jobTitle: string | null;
}

export class UserDto {
  @ApiProperty() id: number;
  @ApiProperty() name: string;
  @ApiProperty() email: string;
  @ApiProperty({ enum: USER_ROLES }) role: UserRole;
  @ApiProperty({ type: String, nullable: true }) jobTitle: string | null;
  @ApiProperty() isActive: boolean;
  @ApiProperty() mustChangePassword: boolean;
  @ApiProperty({ description: 'May post deadlines and announcements (always true for admins)' })
  canPostNotices: boolean;
  @ApiProperty({ description: 'May see who is working where, by name (always true for admins)' })
  canSeeWorkStatus: boolean;
  @ApiProperty({ description: 'Checks expense requests against the policy before the fund code manager approves them' })
  isExpenseController: boolean;
  @ApiProperty({ type: [ProjectRefDto], description: 'Projects the user may log activities for' })
  projects: ProjectRefDto[];
  @ApiProperty({ type: StaffRefDto, nullable: true, description: 'Line manager who approves travel requests' })
  manager: StaffRefDto | null;
  @ApiProperty() createdAt: Date;
}

export class CreateUserDto {
  @ApiProperty({ example: 'Aline Uwase' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @ApiProperty({ example: 'aline.uwase@care.org.rw' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ example: 'Field Officer' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  jobTitle?: string;

  @ApiProperty({ enum: USER_ROLES, default: 'staff' })
  @IsIn(USER_ROLES)
  role: UserRole;

  @ApiPropertyOptional({ type: [Number], description: 'Project ids the user may log activities for' })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  projectIds?: number[];

  @ApiPropertyOptional({ default: false, description: 'Allow posting deadlines and announcements on the board' })
  @IsOptional()
  @IsBoolean()
  canPostNotices?: boolean;

  @ApiPropertyOptional({ default: false, description: 'Allow seeing the names of who is working where (the access list)' })
  @IsOptional()
  @IsBoolean()
  canSeeWorkStatus?: boolean;

  @ApiPropertyOptional({ default: false, description: 'Make the user an expense controller' })
  @IsOptional()
  @IsBoolean()
  isExpenseController?: boolean;

  @ApiPropertyOptional({ type: Number, nullable: true, description: 'Line manager (user id) who approves their travel requests; null clears it' })
  @IsOptional()
  @IsInt()
  managerId?: number | null;
}

export class UpdateUserDto extends PartialType(CreateUserDto) {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UserWithPasswordDto {
  @ApiProperty({ type: UserDto }) user: UserDto;
  @ApiProperty({ description: 'One-time password to share with the user. They must change it at first sign-in.' })
  temporaryPassword: string;
  @ApiProperty({ description: 'Whether an email with a set-password link was sent to the user' })
  emailSent: boolean;
}
