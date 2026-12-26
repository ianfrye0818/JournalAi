import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { PrismaService } from '@src/services/prisma.service';
import { MemoryResponse } from '../shared/memory.response';
import { ListMemoriesQuery } from './ListMemories.query';
import { ListMemoriesResponse } from './ListMemories.response';

@QueryHandler(ListMemoriesQuery)
export class ListMemoriesHandler implements IQueryHandler<
  ListMemoriesQuery,
  ListMemoriesResponse
> {
  constructor(private readonly prisma: PrismaService) {}

  async execute({ userId }: ListMemoriesQuery): Promise<ListMemoriesResponse> {
    const memories = await this.prisma.memory.findMany({
      where: { userId, status: { not: 'forgotten' } },
      orderBy: [{ lastMentionedOn: 'desc' }, { id: 'asc' }],
    });
    return { memories: memories.map((m) => MemoryResponse.from(m)) };
  }
}
