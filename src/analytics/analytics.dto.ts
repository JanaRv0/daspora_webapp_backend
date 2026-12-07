import {
  IsString,
  IsIn,
  Length,
  Matches,
  IsUUID,
  IsOptional,
  IsInt,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
export class PageViewDto {
  @IsString()
  @Length(1, 250)
  @Matches(
    /^\/(?:about|partners|portal|news|events|publications|gallery|contact|privacy|accessibility|credits|stories\/(?:page|partner|team|news|event|publication|conference|meeting|newsletter|gallery|video)\/[a-z0-9]+(?:-[a-z0-9]+)*)?$/,
  )
  path: string;
  @IsUUID('4') sessionId: string;
}
export class AnalyticsQueryDto {
  @IsOptional() @IsIn(['true', 'false']) demo?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(7) @Max(365) days: number = 30;
}
