import { Module } from '@nestjs/common';
import { ClearMemoriesHandler } from './ClearMemories/ClearMemories.handler';
import { DeleteMemoryHandler } from './DeleteMemory/DeleteMemory.handler';
import { ListMemoriesHandler } from './ListMemories/ListMemories.handler';
import { MemoriesController } from './memories.controller';
import { MemoryService } from './memory.service';
import { UpdateMemoryHandler } from './UpdateMemory/UpdateMemory.handler';

@Module({
  controllers: [MemoriesController],
  // Memories are written by a scheduled job rather than a request, so it stays a @Cron service.
  providers: [
    MemoryService,
    ListMemoriesHandler,
    UpdateMemoryHandler,
    DeleteMemoryHandler,
    ClearMemoriesHandler,
  ],
})
export class MemoriesModule {}
