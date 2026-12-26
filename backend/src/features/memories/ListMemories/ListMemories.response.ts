import { ApiProperty } from '@nestjs/swagger';
import { MemoryResponse } from '../shared/memory.response';

export class ListMemoriesResponse {
  @ApiProperty({ type: [MemoryResponse], description: 'Newest first' })
  memories!: MemoryResponse[];
}
