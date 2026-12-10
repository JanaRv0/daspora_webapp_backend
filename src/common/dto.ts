import { Type, Transform } from 'class-transformer';
import {
  IsString,
  Length,
  IsEmail,
  IsIn,
  IsOptional,
  IsUrl,
  Matches,
  IsISO8601,
  IsArray,
  ArrayMaxSize,
  IsUUID,
  IsInt,
  Min,
  Max,
  ValidateIf,
  IsBoolean,
} from 'class-validator';
import { CONTENT_KINDS, ContentKind } from '../entities/content-item.entity';
export class LoginDto {
  @IsEmail()
  @Length(3, 254)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  email: string;
  @IsString() @Length(1, 128) password: string;
}
export class CreateStaffDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 120)
  name: string;
  @IsEmail()
  @Length(3, 254)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  email: string;
  @IsString()
  @Length(12, 128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).+$/, {
    message: 'Password needs uppercase, lowercase and a number',
  })
  password: string;
  @IsIn(['admin', 'creator']) role: 'admin' | 'creator';
}
export class StaffActiveDto {
  @IsBoolean() active: boolean;
}
export class ContentDto {
  @IsOptional() @IsIn(['plain', 'html']) bodyFormat?: 'plain' | 'html';

  @IsIn(CONTENT_KINDS) kind: ContentKind;
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(3, 180)
  title: string;
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 160)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug: string;
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(0, 600)
  summary: string;
  @IsString() @Length(0, 60000) body: string;
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 80)
  country?: string;
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 80)
  category?: string;
  @ValidateIf((o) => o.kind === 'event' || o.eventDate !== undefined)
  @IsISO8601({ strict: true })
  eventDate?: string;
  @IsOptional() @IsBoolean() eventTimeKnown?: boolean;
  @IsOptional() @IsISO8601({ strict: true }) endDate?: string;
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 250)
  location?: string;
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(5, 250)
  @Matches(/^10\.\d{4,9}\/\S+$/)
  doi?: string;
  @IsOptional()
  @IsUrl({ protocols: ['https', 'http'], require_protocol: true })
  @Length(1, 2048)
  externalUrl?: string;
  @ValidateIf((o) => o.kind === 'video' || o.videoUrl !== undefined)
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @Length(1, 2048)
  videoUrl?: string;
  @IsArray() @ArrayMaxSize(30) @IsUUID('all', { each: true }) mediaIds: string[];
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 200)
  designation?: string;
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 200)
  institution?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(/^[+\d\s().-]{5,30}$/)
  phone?: string;
  @IsOptional() @IsString() @Length(1, 250) imageAlt?: string;
  @IsOptional() @IsString() @Length(1, 250) imageCredit?: string;
  @IsOptional() @IsInt() @Min(1) revision?: number;
}
export class ReviewDto {
  @IsInt() @Min(1) revision: number;
  @IsOptional() @IsString() @Length(0, 2000) note?: string;
}
export class ContentQueryDto {
  @IsOptional() @IsISO8601({ strict: true }) dateFrom?: string;
  @IsOptional() @IsISO8601({ strict: true }) dateTo?: string;

  @IsOptional() @IsIn(['draft', 'submitted', 'changes_requested', 'published']) status?: string;
  @IsOptional() @IsIn(['true']) mine?: string;

  @IsOptional()
  @IsIn(['updates', 'dissemination', 'publications', 'partners', 'gallery', 'events', 'pages', 'recurring'])
  scope?: string;

  @IsOptional() @IsIn(['publication', 'newsletter']) disseminationType?: 'publication' | 'newsletter';
  @IsOptional() @IsIn(['research', 'conference']) paperType?: 'research' | 'conference';

  @IsOptional() @IsIn(CONTENT_KINDS) kind?: ContentKind;
  @IsOptional() @IsString() @Length(0, 100) search?: string;
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 80)
  country?: string;
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 80)
  category?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1900) @Max(2200) year?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit: number = 24;
}
export class PortalQueryDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 80)
  country?: string;
  @IsOptional()
  @IsIn(['all', 'member', 'organization'])
  type?: 'all' | 'member' | 'organization';
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(0, 120)
  search?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page: number = 1;
}
