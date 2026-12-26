import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { PrismaService } from '@src/services/prisma.service';
import {
  hashInviteToken,
  INVITE_TTL_MS,
  newInviteToken,
  SignupGate,
} from '../shared/signup-gate';
import { CreateInviteCommand } from './CreateInvite.command';
import { CreateInviteResponse } from './CreateInvite.response';

@CommandHandler(CreateInviteCommand)
export class CreateInviteHandler implements ICommandHandler<
  CreateInviteCommand,
  CreateInviteResponse
> {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gate: SignupGate,
  ) {}

  async execute({
    userId,
  }: CreateInviteCommand): Promise<CreateInviteResponse> {
    await this.gate.assertAdmin(userId);
    const token = newInviteToken();
    await this.prisma.signupInvite.create({
      data: {
        userId,
        tokenHash: hashInviteToken(token),
        expiresAt: new Date(Date.now() + INVITE_TTL_MS),
      },
    });
    return { token };
  }
}
