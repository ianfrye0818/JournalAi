import { NotFoundException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { PrismaService } from '@src/services/prisma.service';
import { SignupGate } from '../shared/signup-gate';
import { RevokeInviteCommand } from './RevokeInvite.command';

@CommandHandler(RevokeInviteCommand)
export class RevokeInviteHandler implements ICommandHandler<
  RevokeInviteCommand,
  void
> {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gate: SignupGate,
  ) {}

  async execute({ userId, id }: RevokeInviteCommand): Promise<void> {
    await this.gate.assertAdmin(userId);
    const { count } = await this.prisma.signupInvite.updateMany({
      where: { id, userId, usedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count === 0) throw new NotFoundException('Invite not found');
  }
}
