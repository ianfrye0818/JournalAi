import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { localDateToDb } from '@src/features/snippets/shared/local-date';
import { PrismaService } from '@src/services/prisma.service';
import { currentDay } from '../memory.service';
import { ClearMemoriesCommand } from './ClearMemories.command';

/** Deletes every memory for good, the forgotten ones included. */
@CommandHandler(ClearMemoriesCommand)
export class ClearMemoriesHandler implements ICommandHandler<ClearMemoriesCommand> {
  constructor(private readonly prisma: PrismaService) {}

  async execute({ user }: ClearMemoriesCommand): Promise<void> {
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      // First: taking the lease away stops a running job from saving what it already read.
      await tx.user.updateMany({
        where: { id: user.id },
        data: { memoryLockedUntil: null },
      });
      await tx.memory.deleteMany({ where: { userId: user.id } });
      // Days the job hadn't got to yet would bring some of it back.
      await tx.dailySession.updateMany({
        where: {
          userId: user.id,
          date: { lt: localDateToDb(currentDay(now, user)) },
        },
        data: { memorizedAt: now },
      });
    });
  }
}
