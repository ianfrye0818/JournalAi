import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { PrismaService } from '@src/services/prisma.service';
import { DeletePushSubscriptionCommand } from './DeletePushSubscription.command';

@CommandHandler(DeletePushSubscriptionCommand)
export class DeletePushSubscriptionHandler implements ICommandHandler<DeletePushSubscriptionCommand> {
  constructor(private readonly prisma: PrismaService) {}

  async execute({
    userId,
    endpoint,
  }: DeletePushSubscriptionCommand): Promise<void> {
    await this.prisma.pushSubscription.deleteMany({
      where: { userId, endpoint },
    });
  }
}
