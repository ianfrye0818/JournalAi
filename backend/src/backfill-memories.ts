/**
 * Reads someone's past days for memories, once, after the feature is first deployed:
 *
 *   docker exec journalai node dist/backfill-memories.js me@example.com        # only counts
 *   docker exec journalai node dist/backfill-memories.js me@example.com --run  # one AI call per day
 *
 * Safe to run again: it reads every day again and updates the memories it finds.
 */
import 'reflect-metadata';
import { currentDay, MemoryService } from './features/memories/memory.service';
import { localDateToDb } from './features/snippets/shared/local-date';
import { AnthropicService } from './services/anthropic.service';
import { configSchema } from './services/configService/config.schema';
import { ConfigService } from './services/configService/config.service';
import { PrismaService } from './services/prisma.service';

async function main() {
  const [email, flag] = process.argv.slice(2);
  if (!email || (flag && flag !== '--run')) {
    throw new Error('Usage: backfill-memories <email> [--run]');
  }
  const config = new ConfigService(configSchema);
  const prisma = new PrismaService(config);
  try {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: { id: true, timezone: true, dayRolloverHour: true },
    });
    if (!user) throw new Error('No account with that email');
    const total = await prisma.dailySession.count({
      where: {
        userId: user.id,
        date: { lt: localDateToDb(currentDay(new Date(), user)) },
      },
    });
    if (!flag) {
      console.log(`${total} finished days to read. Add --run to start.`);
      return;
    }
    let done = 0;
    const service = new MemoryService(prisma, new AnthropicService(config));
    await service.backfill(user, (date) =>
      console.log(`${++done}/${total} ${date}`),
    );
    const memories = await prisma.memory.count({
      where: { userId: user.id, status: { not: 'forgotten' } },
    });
    console.log(`Done: ${memories} memories`);
  } finally {
    await prisma.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
