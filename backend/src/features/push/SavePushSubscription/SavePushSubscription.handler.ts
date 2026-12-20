import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { PrismaService } from '@src/services/prisma.service';
import { SavePushSubscriptionCommand } from './SavePushSubscription.command';

@CommandHandler(SavePushSubscriptionCommand)
export class SavePushSubscriptionHandler implements ICommandHandler<SavePushSubscriptionCommand> {
  constructor(private readonly prisma: PrismaService) {}

  async execute({
    userId,
    request,
  }: SavePushSubscriptionCommand): Promise<void> {
    const values = {
      userId,
      p256dh: request.keys.p256dh,
      auth: request.keys.auth,
    };
    await this.prisma.pushSubscription.upsert({
      where: { endpoint: request.endpoint },
      create: { endpoint: request.endpoint, ...values },
      update: values,
    });
  }
}
