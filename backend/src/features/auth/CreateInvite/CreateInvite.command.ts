import { Command } from '@nestjs/cqrs';
import { CreateInviteResponse } from './CreateInvite.response';

export class CreateInviteCommand extends Command<CreateInviteResponse> {
  constructor(public readonly userId: string) {
    super();
  }
}
