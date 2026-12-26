import type { Memory } from '@prisma/generated';
import { dbToLocalDate } from '@src/features/snippets/shared/local-date';
import type { PrismaService } from '@src/services/prisma.service';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Most memories sent along with an interview, newest first. */
const MAX_FOR_INTERVIEW = 150;

/** How long something settled is still worth knowing about. */
const RESOLVED_DAYS = 30;

export type KnownMemory = Pick<
  Memory,
  'text' | 'category' | 'status' | 'lastMentionedOn'
>;

/** Empty when memory is off. What was known before `date`; interviewing an old day doesn't look ahead. */
export const loadMemoriesForInterview = (
  prisma: PrismaService,
  userId: string,
  date: Date,
): Promise<KnownMemory[]> =>
  prisma.memory.findMany({
    where: {
      userId,
      User: { memoryEnabled: true },
      firstMentionedOn: { lt: date },
      OR: [
        { status: 'active' },
        {
          status: 'resolved',
          lastMentionedOn: {
            gte: new Date(date.getTime() - RESOLVED_DAYS * DAY_MS),
          },
        },
      ],
    },
    orderBy: { lastMentionedOn: 'desc' },
    take: MAX_FOR_INTERVIEW,
    select: { text: true, category: true, status: true, lastMentionedOn: true },
  });

/** One line each. With `numbered`, the AI can refer to a memory by its position (from 1). */
export const formatMemories = (memories: KnownMemory[], numbered = false) =>
  memories
    .map(
      (m, i) =>
        `${numbered ? `${i + 1}.` : '-'} ${m.text} (${m.category}, ${m.status}, last mentioned ${dbToLocalDate(m.lastMentionedOn)})`,
    )
    .join('\n');
