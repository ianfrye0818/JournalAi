import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/generated';
import type { ConfigService } from '@src/services/configService/config.service';
import type { PrismaService } from '@src/services/prisma.service';
import { hashInviteToken, SignupGate } from './signup-gate';

describe(SignupGate, () => {
  const prisma = {
    user: { findUnique: jest.fn(), findFirst: jest.fn() },
    signupInvite: { findUnique: jest.fn(), updateMany: jest.fn() },
  };
  let env: { REGISTRATION_OPEN: boolean; ADMIN_EMAILS: string[] };
  const gate = new SignupGate(
    prisma as unknown as PrismaService,
    { get: (key: keyof typeof env) => env[key] } as unknown as ConfigService,
  );
  const tx = prisma as unknown as Prisma.TransactionClient;
  const invite = {
    expiresAt: new Date(Date.now() + 60_000),
    usedAt: null,
    revokedAt: null,
  };

  beforeEach(() => {
    jest.resetAllMocks();
    env = { REGISTRATION_OPEN: false, ADMIN_EMAILS: ['me@example.com'] };
    prisma.user.findFirst.mockResolvedValue({ id: 'someone' });
  });

  it.each([
    ['an unused invite', invite, null],
    ['an unknown invite', null, 'not_found'],
    ['a revoked invite', { ...invite, revokedAt: new Date() }, 'not_found'],
    ['a used invite', { ...invite, usedAt: new Date() }, 'used'],
    ['an expired invite', { ...invite, expiresAt: new Date(0) }, 'expired'],
  ])('checks %s', async (_name, row, problem) => {
    prisma.signupInvite.findUnique.mockResolvedValue(row);
    expect(await gate.check('token')).toBe(problem);
    expect(prisma.signupInvite.findUnique).toHaveBeenCalledWith({
      where: { tokenHash: hashInviteToken('token') },
    });
  });

  it('needs an invite once an account exists', async () => {
    expect(await gate.check()).toBe('missing');
    await expect(gate.assertAllowed()).rejects.toThrow(ForbiddenException);
    await expect(gate.claim(tx)).rejects.toThrow(ForbiddenException);
  });

  it('lets in the first account, and everyone when registration is open', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    expect(await gate.check()).toBeNull();
    prisma.user.findFirst.mockResolvedValue({ id: 'someone' });
    env.REGISTRATION_OPEN = true;
    expect(await gate.check()).toBeNull();
    await expect(gate.claim(tx)).resolves.toBeUndefined();
  });

  it('claims an invite once', async () => {
    prisma.signupInvite.updateMany.mockResolvedValueOnce({ count: 1 });
    await expect(gate.claim(tx, 'token')).resolves.toBeUndefined();
    prisma.signupInvite.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(gate.claim(tx, 'token')).rejects.toThrow('already used');
  });

  it('only treats ADMIN_EMAILS as admins', async () => {
    prisma.user.findUnique.mockResolvedValue({ email: 'me@example.com' });
    await expect(gate.assertAdmin('a')).resolves.toBeUndefined();
    prisma.user.findUnique.mockResolvedValue({ email: 'other@example.com' });
    await expect(gate.assertAdmin('b')).rejects.toThrow(ForbiddenException);
  });
});
