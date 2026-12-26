import { Module } from '@nestjs/common';
import { DeletePushSubscriptionHandler } from './DeletePushSubscription/DeletePushSubscription.handler';
import { GetPushKeyHandler } from './GetPushKey/GetPushKey.handler';
import { PushSender } from './push-sender';
import { PushController } from './push.controller';
import { ReminderService } from './reminder.service';
import { SavePushSubscriptionHandler } from './SavePushSubscription/SavePushSubscription.handler';

@Module({
  controllers: [PushController],
  providers: [
    PushSender,
    ReminderService,
    GetPushKeyHandler,
    SavePushSubscriptionHandler,
    DeletePushSubscriptionHandler,
  ],
})
export class PushModule {}
