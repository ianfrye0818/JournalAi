import { ApiProperty } from '@nestjs/swagger';
import { type Memory, MemoryCategory, MemoryStatus } from '@prisma/generated';
import { dbToLocalDate } from '@src/features/snippets/shared/local-date';

export const MAX_MEMORY_LENGTH = 300;

/** What a user can set. `forgotten` is what deleting does, and those are never returned. */
export const VISIBLE_STATUSES = [
  MemoryStatus.active,
  MemoryStatus.resolved,
] as const;

export class MemoryResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Stubbed left toe on the bed frame' })
  text!: string;

  @ApiProperty({ enum: MemoryCategory })
  category!: MemoryCategory;

  @ApiProperty({ enum: VISIBLE_STATUSES })
  status!: MemoryStatus;

  @ApiProperty({ example: '2026-12-20' })
  firstMentionedOn!: string;

  @ApiProperty({ example: '2026-12-22' })
  lastMentionedOn!: string;

  static from(memory: Memory): MemoryResponse {
    return {
      id: memory.id,
      text: memory.text,
      category: memory.category,
      status: memory.status,
      firstMentionedOn: dbToLocalDate(memory.firstMentionedOn),
      lastMentionedOn: dbToLocalDate(memory.lastMentionedOn),
    };
  }
}
