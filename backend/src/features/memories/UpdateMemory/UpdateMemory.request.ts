import { ApiProperty } from '@nestjs/swagger';
import type { MemoryStatus } from '@prisma/generated';
import {
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { MAX_MEMORY_LENGTH, VISIBLE_STATUSES } from '../shared/memory.response';

/** Omitted fields stay as they are; null isn't a value either one can have. */
const IfSent = (field: keyof UpdateMemoryRequest) =>
  ValidateIf((body: UpdateMemoryRequest) => body[field] !== undefined);

export class UpdateMemoryRequest {
  @ApiProperty({ required: false, maxLength: MAX_MEMORY_LENGTH })
  @IfSent('text')
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_MEMORY_LENGTH)
  text?: string;

  @ApiProperty({ required: false, enum: VISIBLE_STATUSES })
  @IfSent('status')
  @IsIn(VISIBLE_STATUSES)
  status?: MemoryStatus;
}
