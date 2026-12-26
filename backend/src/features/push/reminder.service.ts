import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@src/services/prisma.service';
import { PushSender } from './push-sender';

/** After this long (a restart, say) a missed reminder is dropped rather than sent late. */
const GRACE_MINUTES = 30;

const toMinutes = (time: string) => {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
};

/** The calendar date and minute of the day on the user's clock. */
export function localClock(now: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const value = (type: string) => parts.find((p) => p.type === type)!.value;
  return {
    date: `${value('year')}-${value('month')}-${value('day')}`,
    minutes: Number(value('hour')) * 60 + Number(value('minute')),
  };
}

/**
 * The local date to remind for, or null when it isn't time. Just after midnight a late reminder
 * still belongs to the evening before.
 */
export function dueReminder(
  now: Date,
  timezone: string,
  reminderTime: string,
): string | null {
  const start = new Date(now.getTime() - GRACE_MINUTES * 60_000);
  const at = toMinutes(reminderTime);
  const today = localClock(now, timezone);
  if (today.minutes >= at && today.minutes - at < GRACE_MINUTES) {
    return today.date;
  }
  const before = localClock(start, timezone);
  return before.date !== today.date && at > before.minutes ? before.date : null;
}

/** The journal day a reminder is about: before the rollover hour it's still the day before. */
export function journalDay(
  date: string,
  reminderTime: string,
  rolloverHour: number,
): string {
  if (toMinutes(reminderTime) >= rolloverHour * 60) return date;
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}

/** Names the waiting snippets if there are any. Otherwise it's a nudge to write something. */
function reminderMessage(day: string, snippets: number) {
  if (snippets === 0) {
    return {
      title: 'A moment for your day',
      body: 'Take a few minutes to wrap up today’s journal.',
      url: '/',
    };
  }
  const waiting = snippets === 1 ? '1 snippet is' : `${snippets} snippets are`;
  return {
    title: 'Wrap up your day',
    body: `${waiting} waiting to become today’s entry.`,
    // The day itself, so it still opens the right one the next morning.
    url: `/day/${day}`,
  };
}

@Injectable()
export class ReminderService {
  private readonly logger = new Logger(ReminderService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly sender: PushSender,
  ) {}

  @Cron('0 * * * * *', { waitForCompletion: true })
  async run(now = new Date()): Promise<void> {
    if (!this.sender.publicKey) return;
    const users = await this.prisma.user.findMany({
      where: {
        isActive: true,
        reminderTime: { not: null },
        PushSubscriptions: { some: {} },
      },
      select: {
        id: true,
        timezone: true,
        dayRolloverHour: true,
        reminderTime: true,
        lastReminderOn: true,
        PushSubscriptions: true,
      },
    });
    for (const user of users) {
      const date = dueReminder(now, user.timezone, user.reminderTime!);
      if (!date || user.lastReminderOn === date) continue;
      try {
        // Claimed before sending: a missed reminder is better than one every minute.
        await this.prisma.user.update({
          where: { id: user.id },
          data: { lastReminderOn: date },
        });
        const day = journalDay(date, user.reminderTime!, user.dayRolloverHour);
        const session = await this.prisma.dailySession.findUnique({
          where: {
            userId_date: {
              userId: user.id,
              date: new Date(`${day}T00:00:00Z`),
            },
          },
          select: {
            status: true,
            _count: { select: { Snippets: { where: { deletedAt: null } } } },
          },
        });
        if (session?.status === 'finalized') continue;
        const message = reminderMessage(day, session?._count.Snippets ?? 0);

        for (const target of user.PushSubscriptions) {
          const result = await this.sender.send(target, message);
          if (result === 'gone') {
            await this.prisma.pushSubscription.deleteMany({
              where: { id: target.id },
            });
          }
        }
      } catch {
        this.logger.error(`Reminder failed for user ${user.id}`);
      }
    }
  }
}
