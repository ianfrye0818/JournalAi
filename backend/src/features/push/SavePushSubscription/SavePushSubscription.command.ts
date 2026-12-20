import { Command } from '@nestjs/cqrs';
import { SavePushSubscriptionRequest } from './SavePushSubscription.request';

export class SavePushSubscriptionCommand extends Command<void> {
  constructor(
    public readonly userId: string,
    public readonly request: SavePushSubscriptionRequest,
  ) {
    super();
  }
}
