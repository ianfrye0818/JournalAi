import { PrismaService } from '@src/services/prisma.service';
import { PushSender } from './push-sender';
import { dueReminder, ReminderService } from './reminder.service';
import { PUSH_ENDPOINT } from './SavePushSubscription/SavePushSubscription.request';

const NY = 'America/New_York';

describe('dueReminder', () => {
  it.each([
    ['at the time', '2026-12-20T01:00:00Z', '20:00', '2026-12-19'],
    ['a little late', '2026-12-20T01:29:00Z', '20:00', '2026-12-19'],
    ['too late', '2026-12-20T01:30:00Z', '20:00', null],
    ['early', '2026-12-20T00:59:00Z', '20:00', null],
    ['late, past midnight', '2026-12-20T05:05:00Z', '23:50', '2026-12-19'],
    ['past midnight, too late', '2026-12-20T05:25:00Z', '23:50', null],
  ])('%s', (_name, now, time, expected) => {
    expect(dueReminder(new Date(now), NY, time)).toBe(expected);
  });
});

describe('PUSH_ENDPOINT', () => {
  it('accepts browser push services and nothing else', () => {
    expect(PUSH_ENDPOINT.test('https://web.push.apple.com/abc')).toBe(true);
    expect(PUSH_ENDPOINT.test('https://fcm.googleapis.com/fcm/send/x')).toBe(
      true,
    );
    for (const url of [
      'http://web.push.apple.com/abc',
      'https://10.56.1.3/x',
      'https://push.apple.com.evil.test/x',
      'https://evilpush.apple.com.test/push.apple.com/',
      'https://evil-push.apple.com@10.0.0.1/',
    ]) {
      expect(PUSH_ENDPOINT.test(url)).toBe(false);
    }
  });
});

describe(ReminderService, () => {
  const now = new Date('2026-12-20T01:00:00Z');
  const user = {
    id: 'u1',
    timezone: NY,
    reminderTime: '20:00',
    lastReminderOn: null as string | null,
    PushSubscriptions: [{ id: 's1', endpoint: 'e', p256dh: 'p', auth: 'a' }],
  };
  const prisma = {
    user: { findMany: jest.fn(), update: jest.fn() },
    dailySession: { count: jest.fn() },
    pushSubscription: { deleteMany: jest.fn() },
  };
  const sender = { publicKey: 'key' as string | null, send: jest.fn() };
  const service = new ReminderService(
    prisma as unknown as PrismaService,
    sender as unknown as PushSender,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    sender.publicKey = 'key';
    prisma.user.findMany.mockResolvedValue([user]);
    prisma.dailySession.count.mockResolvedValue(0);
    sender.send.mockResolvedValue('sent');
  });

  it('sends once and records the day', async () => {
    await service.run(now);
    expect(sender.send).toHaveBeenCalledTimes(1);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { lastReminderOn: '2026-12-19' },
    });

    prisma.user.findMany.mockResolvedValue([
      { ...user, lastReminderOn: '2026-12-19' },
    ]);
    await service.run(now);
    expect(sender.send).toHaveBeenCalledTimes(1);
  });

  it('stays quiet when the day is already finalized', async () => {
    prisma.dailySession.count.mockResolvedValue(1);
    await service.run(now);
    expect(sender.send).not.toHaveBeenCalled();
  });

  it('forgets subscriptions the browser dropped', async () => {
    sender.send.mockResolvedValue('gone');
    await service.run(now);
    expect(prisma.pushSubscription.deleteMany).toHaveBeenCalledWith({
      where: { id: 's1' },
    });
  });

  it('does nothing without VAPID keys', async () => {
    sender.publicKey = null;
    await service.run(now);
    expect(prisma.user.findMany).not.toHaveBeenCalled();
  });
});
