import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { PrismaService } from '@src/services/prisma.service';
import { MemoryResponse } from '../shared/memory.response';
import { UpdateMemoryCommand } from './UpdateMemory.command';
import { UpdateMemoryResponse } from './UpdateMemory.response';

@CommandHandler(UpdateMemoryCommand)
export class UpdateMemoryHandler implements ICommandHandler<
  UpdateMemoryCommand,
  UpdateMemoryResponse
> {
  constructor(private readonly prisma: PrismaService) {}

  async execute({
    userId,
    id,
    request,
  }: UpdateMemoryCommand): Promise<UpdateMemoryResponse> {
    const text = request.text?.trim();
    if (text === '' || (text === undefined && !request.status)) {
      throw new BadRequestException('Send a non-empty text, a status, or both');
    }
    const [memory] = await this.prisma.memory.updateManyAndReturn({
      where: { id, userId, status: { not: 'forgotten' } },
      data: { text, status: request.status },
    });
    if (!memory) throw new NotFoundException('Memory not found');
    return MemoryResponse.from(memory);
  }
}
