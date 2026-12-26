import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { PrismaService } from '@src/services/prisma.service';
import { InviteResponse } from '../shared/invite.response';
import { openInvite, SignupGate } from '../shared/signup-gate';
import { ListInvitesQuery } from './ListInvites.query';
import { ListInvitesResponse } from './ListInvites.response';

@QueryHandler(ListInvitesQuery)
export class ListInvitesHandler implements IQueryHandler<
  ListInvitesQuery,
  ListInvitesResponse
> {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gate: SignupGate,
  ) {}

  async execute({ userId }: ListInvitesQuery): Promise<ListInvitesResponse> {
    if (!(await this.gate.isAdmin(userId))) {
      return { canInvite: false, invites: [] };
    }
    const rows = await this.prisma.signupInvite.findMany({
      where: { userId, ...openInvite() },
      orderBy: { createdAt: 'desc' },
    });
    return {
      canInvite: true,
      invites: rows.map((row) => InviteResponse.from(row)),
    };
  }
}
