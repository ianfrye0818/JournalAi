import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { PrismaService } from '@src/services/prisma.service';
import { DeleteMemoryCommand } from './DeleteMemory.command';

/** Marks it forgotten rather than dropping the row, or the next mention would bring it back. */
@CommandHandler(DeleteMemoryCommand)
export class DeleteMemoryHandler implements ICommandHandler<DeleteMemoryCommand> {
  constructor(private readonly prisma: PrismaService) {}

  async execute({ userId, id }: DeleteMemoryCommand): Promise<void> {
    await this.prisma.memory.updateMany({
      where: { id, userId },
      data: { status: 'forgotten' },
    });
  }
}
