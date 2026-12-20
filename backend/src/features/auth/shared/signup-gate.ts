import { ForbiddenException, Injectable } from '@nestjs/common';
import type { Prisma, SignupInvite } from '@prisma/generated';
import { ConfigService } from '@src/services/configService/config.service';
import { PrismaService } from '@src/services/prisma.service';
import { createHash, randomBytes } from 'node:crypto';

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Why an account can't be created. */
export const SIGNUP_PROBLEMS = {
  missing: 'You need an invite link to create an account',
  not_found: 'This invite link isn’t valid',
  used: 'This invite was already used',
  expired: 'This invite has expired',
} as const;
export type SignupProblem = keyof typeof SIGNUP_PROBLEMS;

export const newInviteToken = () => randomBytes(24).toString('base64url');
export const hashInviteToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

/** Matches invites that can still be used. */
export const openInvite = () => ({
  usedAt: null,
  revokedAt: null,
  expiresAt: { gt: new Date() },
});

/**
 * Decides who may create an account: anyone holding an unused invite. The very first account
 * needs none, and REGISTRATION_OPEN=true lets everyone in.
 */
@Injectable()
export class SignupGate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /** May make invite links. */
  async isAdmin(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    return !!user && this.config.get('ADMIN_EMAILS').includes(user.email);
  }

  async assertAdmin(userId: string): Promise<void> {
    if (!(await this.isAdmin(userId))) {
      throw new ForbiddenException('Only the app’s admin can do that');
    }
  }

  /** Null when signing up is allowed. */
  async check(token?: string): Promise<SignupProblem | null> {
    const invite = token
      ? await this.prisma.signupInvite.findUnique({
          where: { tokenHash: hashInviteToken(token) },
        })
      : null;
    const problem = token ? inviteProblem(invite) : 'missing';
    return problem && (await this.isOpen(this.prisma)) ? null : problem;
  }

  async assertAllowed(token?: string): Promise<void> {
    const problem = await this.check(token);
    if (problem) throw new ForbiddenException(SIGNUP_PROBLEMS[problem]);
  }

  /** Uses up the invite, in the transaction that creates its account. */
  async claim(tx: Prisma.TransactionClient, token?: string): Promise<void> {
    if (token) {
      const { count } = await tx.signupInvite.updateMany({
        where: { tokenHash: hashInviteToken(token), ...openInvite() },
        data: { usedAt: new Date() },
      });
      if (count > 0) return;
    }
    if (await this.isOpen(tx)) return;
    // The invite was fine a moment ago, so someone else just used it.
    throw new ForbiddenException(SIGNUP_PROBLEMS[token ? 'used' : 'missing']);
  }

  private async isOpen(db: Prisma.TransactionClient): Promise<boolean> {
    if (this.config.get('REGISTRATION_OPEN')) return true;
    return (await db.user.findFirst({ select: { id: true } })) === null;
  }
}

function inviteProblem(invite: SignupInvite | null): SignupProblem | null {
  if (!invite || invite.revokedAt) return 'not_found';
  if (invite.usedAt) return 'used';
  if (invite.expiresAt <= new Date()) return 'expired';
  return null;
}
