import type { PrismaService } from '@src/services/prisma.service';
import type { PushSender } from './push-sender';

/** Server problems stay true for a while, so a phone that's off still hears about them later. */
const TTL_SECONDS = 12 * 60 * 60;

/** Tells every device of the admins about a server problem. Returns how many were reached. */
export async function alertAdmins(
  prisma: Pick<PrismaService, 'pushSubscription'>,
  sender: Pick<PushSender, 'send'>,
  adminEmails: string[],
  { title, body }: { title: string; body: string },
): Promise<number> {
  if (adminEmails.length === 0) return 0;
  const devices = await prisma.pushSubscription.findMany({
    where: { User: { email: { in: adminEmails } } },
    select: { endpoint: true, p256dh: true, auth: true },
  });
  const message = { title, body, tag: 'server', url: '/settings' };
  const results = await Promise.all(
    devices.map((device) => sender.send(device, message, TTL_SECONDS)),
  );
  return results.filter((result) => result === 'sent').length;
}
