import { Command } from '@nestjs/cqrs';

export class RevokeInviteCommand extends Command<void> {
  constructor(
    public readonly userId: string,
    public readonly id: string,
  ) {
    super();
  }
}
