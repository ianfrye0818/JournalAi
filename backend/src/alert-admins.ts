/**
 * Sends the admins a push notification from a script on the server, such as the backup check:
 *
 *   docker exec journalai node dist/alert-admins.js "Title" "Body"
 *
 * Fails when no device was reached, so the calling script can log it.
 */
import 'reflect-metadata';
import { alertAdmins } from './features/push/admin-alert';
import { PushSender } from './features/push/push-sender';
import { configSchema } from './services/configService/config.schema';
import { ConfigService } from './services/configService/config.service';
import { PrismaService } from './services/prisma.service';

async function main() {
  const [title, body] = process.argv.slice(2);
  if (!title || !body) throw new Error('Usage: alert-admins "Title" "Body"');
  const config = new ConfigService(configSchema);
  const prisma = new PrismaService(config);
  try {
    const reached = await alertAdmins(
      prisma,
      new PushSender(config),
      config.get('ADMIN_EMAILS'),
      { title, body },
    );
    console.log(`Alert sent to ${reached} device${reached === 1 ? '' : 's'}`);
    if (reached === 0) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
