import { Command } from '@nestjs/cqrs';
import { UpdateMemoryRequest } from './UpdateMemory.request';
import { UpdateMemoryResponse } from './UpdateMemory.response';

export class UpdateMemoryCommand extends Command<UpdateMemoryResponse> {
  constructor(
    public readonly userId: string,
    public readonly id: string,
    public readonly request: UpdateMemoryRequest,
  ) {
    super();
  }
}
