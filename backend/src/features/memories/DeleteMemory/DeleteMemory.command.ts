import { Command } from '@nestjs/cqrs';

export class DeleteMemoryCommand extends Command<void> {
  constructor(
    public readonly userId: string,
    public readonly id: string,
  ) {
    super();
  }
}
