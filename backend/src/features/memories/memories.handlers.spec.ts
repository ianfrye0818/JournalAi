import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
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
