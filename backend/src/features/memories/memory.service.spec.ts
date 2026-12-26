import type { Memory } from '@prisma/generated';
import { UnusableAiResponseException } from '@src/services/anthropic.service';
import { currentDay, MemoryService } from './memory.service';

const NOW = new Date('2026-12-23T12:00:00Z');
const day = (date: string) => new Date(`${date}T00:00:00Z`);

const memory = (overrides: Partial<Memory> = {}): Memory => ({
  id: 'toe',
  text: 'Stubbed left toe on the bed frame, Dec 20',
  category: 'health',
  status: 'active',
  firstMentionedOn: day('2026-12-20'),
  lastMentionedOn: day('2026-12-20'),
  createdAt: day('2026-12-21'),
  updatedAt: day('2026-12-21'),
  userId: 'u',
  ...overrides,
});

const fact = (text: string) => ({
  text,
  category: 'person' as const,
  status: 'active' as const,
});

function setup({
  known = [memory()],
  forgotten = [] as string[],
  tidiedFor = '2026-12',
  dayRead = '2026-12-22',
} = {}) {
  const tx = {
    memory: {
      findMany: jest.fn(({ where }: { where: { status: unknown } }) =>
        Promise.resolve(
          where.status === 'forgotten'
            ? forgotten.map((text) => ({ text }))
            : known,
        ),
      ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      createMany: jest.fn(),
      deleteMany: jest.fn(),
    },
    dailySession: {
      findFirst: jest.fn().mockResolvedValue({
        date: day(dayRead),
        Entry: { title: null, body: 'My toe feels better.' },
        Snippets: [{ text: 'toe better' }],
        Questions: [],
      }),
      updateMany: jest.fn(),
    },
    user: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'u',
          timezone: 'UTC',
          dayRolloverHour: 4,
          memoriesTidiedFor: tidiedFor,
        },
      ]),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      update: jest.fn(),
    },
  };
  const prisma = {
    ...tx,
    $queryRaw: jest.fn().mockResolvedValue([{ id: 's' }]),
    $transaction: (fn: (client: typeof tx) => unknown) => fn(tx),
  };
  const ai = {
    generateStructured: jest.fn().mockResolvedValue({ add: [], update: [] }),
  };
  const service = new MemoryService(prisma as never, ai as never);
  return { service, prisma, ai };
}

describe(MemoryService, () => {
  it('keeps a day open until the rollover hour on the user’s clock', () => {
    const user = { id: 'u', timezone: 'America/New_York', dayRolloverHour: 4 };
    expect(currentDay(new Date('2026-12-23T08:30:00Z'), user)).toBe(
      '2026-12-22',
    );
    expect(currentDay(new Date('2026-12-23T09:30:00Z'), user)).toBe(
      '2026-12-23',
    );
  });

  it('updates the memory a day follows up on and marks the day read', async () => {
    const { service, prisma, ai } = setup();
    const text = 'Stubbed left toe on the bed frame, Dec 20; better by Dec 22';
    ai.generateStructured.mockResolvedValue({
      add: [fact('Sister Emma lives in Denver')],
      update: [{ number: 1, text, category: 'health', status: 'resolved' }],
    });

    await service.run(NOW);

    const [[request]] = ai.generateStructured.mock.calls as [
      [{ tier: string; messages: { content: string }[] }],
    ];
    expect(request.tier).toBe('small');
    expect(request.messages[0].content).toContain('1. Stubbed left toe');
    expect(request.messages[0].content).toContain('My toe feels better.');
    expect(prisma.memory.updateMany).toHaveBeenCalledWith({
      // Conditional on the version that was read, so the user's own edits win.
      where: { id: 'toe', userId: 'u', updatedAt: memory().updatedAt },
      data: {
        text,
        category: 'health',
        status: 'resolved',
        firstMentionedOn: day('2026-12-20'),
        lastMentionedOn: day('2026-12-22'),
      },
    });
    expect(prisma.memory.createMany).toHaveBeenCalledWith({
      data: [
        {
          ...fact('Sister Emma lives in Denver'),
          userId: 'u',
          firstMentionedOn: day('2026-12-22'),
          lastMentionedOn: day('2026-12-22'),
        },
      ],
    });
    expect(prisma.dailySession.updateMany).toHaveBeenCalledWith({
      where: { id: 's', userId: 'u' },
      data: { memorizedAt: expect.any(Date) as unknown },
    });
  });

  it('does not let an old day overwrite what a later one said', async () => {
    const { service, prisma, ai } = setup({ dayRead: '2026-12-10' });
    ai.generateStructured.mockResolvedValue({
      add: [],
      update: [{ number: 1, ...fact('Old news') }],
    });

    await service.run(NOW);

    expect(prisma.memory.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          firstMentionedOn: day('2026-12-10'),
          lastMentionedOn: day('2026-12-20'),
        },
      }),
    );
  });

  it('ignores made-up numbers, repeats, and anything the user removed', async () => {
    const { service, prisma, ai } = setup({ forgotten: ['Has an ex, Jo'] });
    ai.generateStructured.mockResolvedValue({
      add: [
        fact('has an ex, jo'),
        fact('stubbed left toe on the bed frame, dec 20'),
      ],
      update: [
        { number: 0, ...fact('x') },
        { number: 9, ...fact('x') },
      ],
    });

    await service.run(NOW);

    const [[{ messages }]] = ai.generateStructured.mock.calls as [
      [{ messages: { content: string }[] }],
    ];
    expect(messages[0].content).toContain('<forgotten>\n- Has an ex, Jo');
    expect(prisma.memory.createMany).not.toHaveBeenCalled();
    expect(prisma.memory.updateMany).not.toHaveBeenCalled();
  });

  it('retries after an outage but moves past a day the AI cannot read', async () => {
    const { service, prisma, ai } = setup();
    ai.generateStructured.mockRejectedValueOnce(new Error('down'));
    await service.run(NOW);
    expect(prisma.dailySession.updateMany).not.toHaveBeenCalled();
    // The lease is released either way.
    expect(prisma.user.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: { memoryLockedUntil: null } }),
    );

    ai.generateStructured.mockRejectedValueOnce(
      new UnusableAiResponseException(),
    );
    await service.run(NOW);
    expect(prisma.dailySession.updateMany).toHaveBeenCalledTimes(1);
  });

  it('saves nothing once the lease is taken away while the AI works', async () => {
    const { service, prisma, ai } = setup();
    ai.generateStructured.mockImplementation(() => {
      // What clearing or turning memory off does.
      prisma.user.updateMany.mockResolvedValue({ count: 0 });
      return Promise.resolve({ add: [fact('Too late')], update: [] });
    });

    await service.run(NOW);

    expect(prisma.memory.createMany).not.toHaveBeenCalled();
    expect(prisma.dailySession.updateMany).not.toHaveBeenCalled();
  });

  it('leaves out people who turned memory off', async () => {
    const { service, prisma } = setup();
    await service.run(NOW);
    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isActive: true, memoryEnabled: true },
      }),
    );
  });

  it('does nothing without due days, or while another process has the lease', async () => {
    const { service, prisma, ai } = setup();
    prisma.$queryRaw.mockResolvedValueOnce([]);
    await service.run(NOW);
    expect(prisma.user.updateMany).not.toHaveBeenCalled();

    prisma.user.updateMany.mockResolvedValueOnce({ count: 0 });
    await service.run(NOW);
    expect(ai.generateStructured).not.toHaveBeenCalled();
  });

  it('tidies once a month: merges duplicates and settles what is over', async () => {
    const { service, prisma, ai } = setup({
      tidiedFor: '2026-11',
      known: [
        memory(),
        memory({ id: 'toe-2', firstMentionedOn: day('2026-12-18') }),
        memory({ id: 'trip', text: 'Trip to Rome in November' }),
      ],
    });
    prisma.$queryRaw.mockResolvedValue([]);
    ai.generateStructured.mockResolvedValue({
      merge: [
        { numbers: [1, 2], ...fact('Stubbed left toe') },
        { numbers: [2, 3], ...fact('Reuses one') },
        { numbers: [3, 3], ...fact('Only one') },
      ],
      resolve: [1, 3, 7],
    });

    await service.run(NOW);

    expect(prisma.memory.updateMany.mock.calls).toEqual([
      [
        {
          where: expect.objectContaining({ id: 'toe' }) as unknown,
          data: {
            ...fact('Stubbed left toe'),
            firstMentionedOn: day('2026-12-18'),
            lastMentionedOn: day('2026-12-20'),
          },
        },
      ],
      [
        {
          where: expect.objectContaining({ id: 'trip' }) as unknown,
          data: { status: 'resolved' },
        },
      ],
    ]);
    expect(prisma.memory.deleteMany).toHaveBeenCalledTimes(1);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'u' },
      data: { memoriesTidiedFor: '2026-12' },
    });
  });
});
