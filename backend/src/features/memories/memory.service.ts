import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import type { Memory, Prisma, User } from '@prisma/generated';
import { localClock } from '@src/features/push/reminder.service';
import {
  dbToLocalDate,
  localDateToDb,
} from '@src/features/snippets/shared/local-date';
import {
  AnthropicService,
  UnusableAiResponseException,
} from '@src/services/anthropic.service';
import { PrismaService } from '@src/services/prisma.service';
import {
  buildExtractMessage,
  EXTRACT_SYSTEM_PROMPT,
  type ExtractOutput,
  extractOutputSchema,
} from './prompts/extract.prompt';
import {
  buildTidyMessage,
  TIDY_SYSTEM_PROMPT,
  type TidyOutput,
  tidyOutputSchema,
} from './prompts/tidy.prompt';

const HOUR_MS = 60 * 60 * 1000;
/** Longer than one AI call can take with its retries. Renewed before each one. */
const LEASE_MS = HOUR_MS;
/** Most existing memories the AI sees, newest first. */
const MAX_KNOWN = 300;

/** The right to change one user's memories. Clearing them or turning memory off takes it away. */
type Lease = {
  /** Before each AI call. Throws when the lease is gone. */
  renew: () => Promise<void>;
  /** First in each transaction that saves, so nothing is saved after the lease is gone. */
  assertHeld: (tx: Prisma.TransactionClient) => Promise<void>;
};

type MemoryUser = Pick<User, 'id' | 'timezone' | 'dayRolloverHour'>;

const earlier = (a: Date, b: Date) => (a < b ? a : b);
const later = (a: Date, b: Date) => (a > b ? a : b);
const normalize = (text: string) => text.trim().toLowerCase();

/** The journal day in progress on the user's clock; the days before it are over. */
export const currentDay = (
  now: Date,
  { timezone, dayRolloverHour }: MemoryUser,
) =>
  localClock(new Date(now.getTime() - dayRolloverHour * HOUR_MS), timezone)
    .date;

/**
 * Reads each day once it's over and keeps the facts worth knowing later, so interviews don't ask
 * about things an earlier day already said. Editing a past day makes it due again.
 */
@Injectable()
export class MemoryService {
  private readonly logger = new Logger(MemoryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AnthropicService,
  ) {}

  // Hourly, since days end at different times around the world. No AI call when nothing changed.
  @Cron('0 20 * * * *', { waitForCompletion: true })
  async run(now = new Date()): Promise<void> {
    const users = await this.prisma.user.findMany({
      where: { isActive: true, memoryEnabled: true },
      select: {
        id: true,
        timezone: true,
        dayRolloverHour: true,
        memoriesTidiedFor: true,
      },
    });
    for (const user of users) {
      try {
        const today = currentDay(now, user);
        const month = today.slice(0, 7);
        const days = await this.dueDays(user.id, today);
        const tidy = user.memoriesTidiedFor !== month;
        if (days.length === 0 && !tidy) continue;

        await this.withLease(user.id, async (lease) => {
          for (const { id } of days) {
            await lease.renew();
            await this.memorizeDay(user.id, id, lease);
          }
          if (tidy) {
            await lease.renew();
            await this.tidy(user.id, today, lease);
          }
        });
      } catch (error) {
        this.logger.error(
          `Memories failed for user ${user.id}; the next hourly check will retry. ${error instanceof Error ? error.message : ''}`,
        );
      }
    }
  }

  /** Reads every finished day again, oldest first, then tidies. For the backfill script. */
  async backfill(
    user: MemoryUser,
    onDay: (date: string) => void,
    now = new Date(),
  ): Promise<void> {
    const today = currentDay(now, user);
    const done = await this.withLease(user.id, async (lease) => {
      const days = await this.prisma.dailySession.findMany({
        where: { userId: user.id, date: { lt: localDateToDb(today) } },
        orderBy: { date: 'asc' },
        select: { id: true, date: true },
      });
      for (const { id, date } of days) {
        await lease.renew();
        await this.memorizeDay(user.id, id, lease);
        onDay(dbToLocalDate(date));
      }
      await lease.renew();
      await this.tidy(user.id, today, lease);
    });
    if (!done) throw new Error('Memory is off, or being updated right now');
  }

  /** Finished days never read, or changed since. Oldest first. */
  private dueDays(userId: string, today: string) {
    return this.prisma.$queryRaw<{ id: string }[]>`
      SELECT s."id" FROM "daily_session" s
      WHERE s."userId" = ${userId} AND s."date" < ${today}::date
        AND (
          s."memorizedAt" IS NULL
          OR EXISTS (SELECT 1 FROM "entry" e
            WHERE e."sessionId" = s."id" AND e."updatedAt" > s."memorizedAt")
          OR (
            NOT EXISTS (SELECT 1 FROM "entry" e WHERE e."sessionId" = s."id")
            AND (
              EXISTS (SELECT 1 FROM "snippet" n
                WHERE n."sessionId" = s."id" AND n."updatedAt" > s."memorizedAt")
              OR EXISTS (SELECT 1 FROM "question" q
                WHERE q."sessionId" = s."id" AND q."answeredAt" > s."memorizedAt")
            )
          )
        )
      ORDER BY s."date"`;
  }

  private async memorizeDay(
    userId: string,
    sessionId: string,
    lease: Lease,
  ): Promise<void> {
    // Taken before reading, so an edit made while the AI works makes the day due again.
    const memorizedAt = new Date();
    const session = await this.prisma.dailySession.findFirst({
      where: { id: sessionId, userId },
      select: {
        date: true,
        Entry: { select: { title: true, body: true } },
        Snippets: {
          where: { deletedAt: null },
          orderBy: { capturedAt: 'asc' },
          select: { text: true },
        },
        Questions: {
          orderBy: [{ round: 'asc' }, { order: 'asc' }],
          select: { text: true, answer: true, skipped: true },
        },
      },
    });
    if (!session) return;

    const known = await this.known(userId);
    const forgotten = await this.prisma.memory.findMany({
      where: { userId, status: 'forgotten' },
      orderBy: { updatedAt: 'desc' },
      take: MAX_KNOWN,
      select: { text: true },
    });

    let output: ExtractOutput = { add: [], update: [] };
    if (session.Entry || session.Snippets.length > 0) {
      try {
        output = await this.ai.generateStructured({
          label: 'memory',
          tier: 'small',
          system: EXTRACT_SYSTEM_PROMPT,
          messages: [
            {
              role: 'user',
              content: buildExtractMessage({
                date: dbToLocalDate(session.date),
                entry: session.Entry,
                snippets: session.Snippets,
                questions: session.Questions,
                memories: known,
                forgotten: forgotten.map((m) => m.text),
              }),
            },
          ],
          schema: extractOutputSchema,
        });
      } catch (error) {
        // One day the AI can't handle shouldn't hold up the rest or be retried every hour.
        if (!(error instanceof UnusableAiResponseException)) throw error;
        this.logger.warn(`Skipped memories for day ${sessionId}`);
      }
    }

    const { date } = session;
    await this.prisma.$transaction(async (tx) => {
      await lease.assertHeld(tx);
      const updated = new Set<Memory>();
      for (const { number, ...fields } of output.update) {
        const memory = known[number - 1];
        if (!memory || updated.has(memory)) continue;
        updated.add(memory);
        await updateUnchanged(tx, memory, {
          // Rereading an old day must not undo what a later one said.
          ...(date >= memory.lastMentionedOn && fields),
          firstMentionedOn: earlier(memory.firstMentionedOn, date),
          lastMentionedOn: later(memory.lastMentionedOn, date),
        });
      }

      const seen = new Set(
        [...known, ...forgotten].map((m) => normalize(m.text)),
      );
      const added = output.add.filter(({ text }) => {
        const key = normalize(text);
        return !seen.has(key) && seen.add(key);
      });
      if (added.length > 0) {
        await tx.memory.createMany({
          data: added.map((fields) => ({
            ...fields,
            userId,
            firstMentionedOn: date,
            lastMentionedOn: date,
          })),
        });
      }
      await tx.dailySession.updateMany({
        where: { id: sessionId, userId },
        data: { memorizedAt },
      });
    });
  }

  /** Merges duplicates and settles what's long over, so the list stays short. */
  private async tidy(
    userId: string,
    today: string,
    lease: Lease,
  ): Promise<void> {
    const known = await this.known(userId);
    let output: TidyOutput = { merge: [], resolve: [] };
    if (known.length > 1) {
      try {
        output = await this.ai.generateStructured({
          label: 'memory-tidy',
          tier: 'small',
          system: TIDY_SYSTEM_PROMPT,
          messages: [{ role: 'user', content: buildTidyMessage(today, known) }],
          schema: tidyOutputSchema,
        });
      } catch (error) {
        if (!(error instanceof UnusableAiResponseException)) throw error;
        this.logger.warn(`Skipped the memory tidy-up for user ${userId}`);
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await lease.assertHeld(tx);
      const used = new Set<Memory>();
      for (const { numbers, ...fields } of output.merge) {
        const group = [...new Set(numbers)].map((n) => known[n - 1]);
        if (group.length < 2 || group.some((m) => !m || used.has(m))) continue;
        group.forEach((m) => used.add(m));

        const [keep, ...rest] = group;
        const kept = await updateUnchanged(tx, keep, {
          ...fields,
          firstMentionedOn: group
            .map((m) => m.firstMentionedOn)
            .reduce(earlier),
          lastMentionedOn: group.map((m) => m.lastMentionedOn).reduce(later),
        });
        // The user just changed the one to keep; leave the others for next month.
        if (!kept) continue;
        for (const m of rest) {
          await tx.memory.deleteMany({ where: unchanged(m) });
        }
      }
      for (const n of output.resolve) {
        const memory = known[n - 1];
        if (!memory || used.has(memory)) continue;
        await updateUnchanged(tx, memory, { status: 'resolved' });
      }
      await tx.user.update({
        where: { id: userId },
        data: { memoriesTidiedFor: today.slice(0, 7) },
      });
    });
  }

  private known(userId: string): Promise<Memory[]> {
    return this.prisma.memory.findMany({
      where: { userId, status: { not: 'forgotten' } },
      orderBy: [{ lastMentionedOn: 'desc' }, { id: 'asc' }],
      take: MAX_KNOWN,
    });
  }

  /** Runs `work` unless memory is off or another process has the lease; says whether it ran. */
  private async withLease(
    userId: string,
    work: (lease: Lease) => Promise<void>,
  ): Promise<boolean> {
    const next = () => new Date(Date.now() + LEASE_MS);
    let until = next();
    const { count } = await this.prisma.user.updateMany({
      where: {
        id: userId,
        memoryEnabled: true,
        OR: [
          { memoryLockedUntil: null },
          { memoryLockedUntil: { lt: new Date() } },
        ],
      },
      data: { memoryLockedUntil: until },
    });
    if (count === 0) return false;

    try {
      const extend = async (
        client: Prisma.TransactionClient,
        memoryLockedUntil: Date,
      ) => {
        const held = await client.user.updateMany({
          where: { id: userId, memoryLockedUntil: until },
          data: { memoryLockedUntil },
        });
        if (held.count === 0) throw new Error('Lost the memory lease');
      };
      await work({
        renew: async () => {
          const renewed = next();
          await extend(this.prisma, renewed);
          until = renewed;
        },
        // Writes the same time: that locks the row, so a clear can't slip in before the commit.
        assertHeld: (tx) => extend(tx, until),
      });
    } finally {
      await this.prisma.user.updateMany({
        where: { id: userId, memoryLockedUntil: until },
        data: { memoryLockedUntil: null },
      });
    }
    return true;
  }
}

/** Matches a memory only as it was read: an edit the user made meanwhile wins over the AI. */
const unchanged = ({ id, userId, updatedAt }: Memory) => ({
  id,
  userId,
  updatedAt,
});

const updateUnchanged = async (
  tx: Prisma.TransactionClient,
  memory: Memory,
  data: Prisma.MemoryUpdateManyMutationInput,
): Promise<boolean> => {
  const { count } = await tx.memory.updateMany({
    where: unchanged(memory),
    data,
  });
  return count > 0;
};
