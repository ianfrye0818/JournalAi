import { Command } from '@nestjs/cqrs';

export class DeletePushSubscriptionCommand extends Command<void> {
  constructor(
    public readonly userId: string,
    public readonly endpoint: string,
  ) {
    super();
  }
}
