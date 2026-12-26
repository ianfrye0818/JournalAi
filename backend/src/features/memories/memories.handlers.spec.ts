import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { makeUser } from '@src/features/auth/shared/user.fixture';
import { ClearMemoriesCommand } from './ClearMemories/ClearMemories.command';
import { ClearMemoriesHandler } from './ClearMemories/ClearMemories.handler';
import { setMemoryEnabled } from './shared/memory-switch';
import { DeleteMemoryCommand } from './DeleteMemory/DeleteMemory.command';
import { DeleteMemoryHandler } from './DeleteMemory/DeleteMemory.handler';
import { UpdateMemoryCommand } from './UpdateMemory/UpdateMemory.command';
import { UpdateMemoryHandler } from './UpdateMemory/UpdateMemory.handler';
import { UpdateMemoryRequest } from './UpdateMemory/UpdateMemory.request';

const day = new Date('2026-12-20T00:00:00Z');

describe('memory handlers', () => {
  const prisma = {
    memory: { updateManyAndReturn: jest.fn(), updateMany: jest.fn() },
  };
  const update = new UpdateMemoryHandler(prisma as never);

  beforeEach(() => jest.resetAllMocks());

  it("fixes only the user's own, visible memory", async () => {
    prisma.memory.updateManyAndReturn.mockResolvedValue([
      {
        id: 'm',
        text: 'Broke right toe',
        category: 'health',
        status: 'active',
        firstMentionedOn: day,
        lastMentionedOn: day,
      },
    ]);

    await expect(
      update.execute(
        new UpdateMemoryCommand('u', 'm', { text: ' Broke right toe ' }),
      ),
    ).resolves.toMatchObject({
      text: 'Broke right toe',
      lastMentionedOn: '2026-12-20',
    });
    expect(prisma.memory.updateManyAndReturn).toHaveBeenCalledWith({
      where: { id: 'm', userId: 'u', status: { not: 'forgotten' } },
      data: { text: 'Broke right toe', status: undefined },
    });
  });

  it('answers 404 for a missing one and 400 for nothing to change', async () => {
    prisma.memory.updateManyAndReturn.mockResolvedValue([]);
    await expect(
      update.execute(new UpdateMemoryCommand('u', 'm', { text: 'x' })),
    ).rejects.toThrow(NotFoundException);
    for (const request of [{}, { text: '  ' }]) {
      await expect(
        update.execute(new UpdateMemoryCommand('u', 'm', request)),
      ).rejects.toThrow(BadRequestException);
    }
  });

  it('rejects null and hidden statuses', () => {
    const errors = (body: object) =>
      validateSync(plainToInstance(UpdateMemoryRequest, body)).length;
    expect(errors({ status: 'resolved' })).toBe(0);
    expect(errors({ status: 'forgotten' })).toBe(1);
    expect(errors({ text: null })).toBe(1);
  });

  describe('clearing and switching', () => {
    const tx = {
      user: { updateMany: jest.fn() },
      memory: { deleteMany: jest.fn() },
      dailySession: { updateMany: jest.fn() },
    };
    const client = {
      $transaction: (fn: (db: typeof tx) => unknown) => fn(tx),
    } as never;

    beforeEach(() => tx.user.updateMany.mockResolvedValue({ count: 1 }));

    it('clears everything, stops a running job, and skips past days', async () => {
      const user = makeUser();
      await new ClearMemoriesHandler(client).execute(
        new ClearMemoriesCommand(user),
      );
      expect(tx.user.updateMany).toHaveBeenCalledWith({
        where: { id: user.id },
        data: { memoryLockedUntil: null },
      });
      expect(tx.memory.deleteMany).toHaveBeenCalledWith({
        where: { userId: user.id },
      });
      expect(tx.dailySession.updateMany).toHaveBeenCalledWith({
        where: { userId: user.id, date: { lt: expect.any(Date) as unknown } },
        data: { memorizedAt: expect.any(Date) as unknown },
      });
    });

    it('skips the days written while off only when it really turns on', async () => {
      await setMemoryEnabled(client, 'u', false);
      tx.user.updateMany.mockResolvedValueOnce({ count: 0 });
      await setMemoryEnabled(client, 'u', true); // already on
      expect(tx.dailySession.updateMany).not.toHaveBeenCalled();

      await setMemoryEnabled(client, 'u', true);
      expect(tx.dailySession.updateMany).toHaveBeenCalledWith({
        where: { userId: 'u' },
        data: { memorizedAt: expect.any(Date) as unknown },
      });
    });
  });

  it('remembers what was removed, so it is not saved again', async () => {
    await new DeleteMemoryHandler(prisma as never).execute(
      new DeleteMemoryCommand('u', 'm'),
    );
    expect(prisma.memory.updateMany).toHaveBeenCalledWith({
      where: { id: 'm', userId: 'u' },
      data: { status: 'forgotten' },
    });
  });
});
