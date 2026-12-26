import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate, IsInt, IsISO8601, Matches, Max, Min } from 'class-validator';
import { LOCAL_DATE_PATTERN } from '@src/features/snippets/shared/local-date';

/** Query of the upload; the body is the JPEG itself. */
export class UploadPhotoRequest {
  @ApiProperty({ example: '2026-12-20', description: 'The day it belongs to' })
  @Matches(LOCAL_DATE_PATTERN, { message: 'localDate must be YYYY-MM-DD' })
  @IsISO8601({ strict: true })
  localDate!: string;

  @ApiProperty()
  @Type(() => Date)
  @IsDate()
  addedAt!: Date;

  @ApiProperty()
  @IsInt()
  @Min(1)
  @Max(20_000)
  width!: number;

  @ApiProperty()
  @IsInt()
  @Min(1)
  @Max(20_000)
  height!: number;
}
