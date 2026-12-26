import type { PrismaService } from '@src/services/prisma.service';

/**
 * Turns memory on or off. Off stops a running job too. Turning it back on skips every day so far,
 * so nothing written while it was off is read unless it's edited later.
 */
export const setMemoryEnabled = (
  prisma: PrismaService,
  userId: string,
  enabled: boolean,
): Promise<void> =>
  prisma.$transaction(async (tx) => {
    const { count } = await tx.user.updateMany({
      where: { id: userId, memoryEnabled: !enabled },
      data: { memoryEnabled: enabled, memoryLockedUntil: null },
    });
    if (count === 0 || !enabled) return;
    await tx.dailySession.updateMany({
      where: { userId },
      data: { memorizedAt: new Date() },
    });
  });
