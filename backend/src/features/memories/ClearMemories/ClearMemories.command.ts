import { Command } from '@nestjs/cqrs';
import type { AuthUser } from '@src/decorators/current-user.decorator';

export class ClearMemoriesCommand extends Command<void> {
  constructor(public readonly user: AuthUser) {
    super();
  }
}
