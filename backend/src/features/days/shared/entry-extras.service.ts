import { Injectable, Logger } from '@nestjs/common';
import type { Entry, Prisma } from '@prisma/generated';
import type {
  EntryInspiration,
  EntryWeather,
} from '@src/features/entries/shared/entry-extras';
import { localClock } from '@src/features/push/reminder.service';
import { formatError } from '@src/lib/utils';
import { InspirationService } from '@src/services/inspiration.service';
import { PrismaService } from '@src/services/prisma.service';
import { WeatherService } from '@src/services/weather.service';

/** How many past entries a new quote or verse must differ from. */
const NO_REPEAT_ENTRIES = 60;

/** Ready to save: the JSON forms of `EntryInspiration` and `EntryWeather`. */
type Extras = {
  inspiration?: Prisma.InputJsonObject;
  weather?: Prisma.InputJsonObject;
};

/**
 * The quote or verse and the weather that go on an entry beside the AI's text. Nice to have, so
 * this never throws: whatever can't be fetched is left out.
 */
@Injectable()
export class EntryExtrasService {
  private readonly logger = new Logger(EntryExtrasService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly inspiration: InspirationService,
    private readonly weather: WeatherService,
  ) {}

  /** Only what `existing` lacks: regenerating the text keeps the day's quote and weather. */
  async collect(
    userId: string,
    date: string,
    existing: Pick<Entry, 'inspiration' | 'weather'> | null,
    now = new Date(),
  ): Promise<Extras> {
    const [inspiration, weather] = await Promise.all([
      existing?.inspiration
        ? undefined
        : this.optional('quote', () => this.pickInspiration(userId)),
      existing?.weather
        ? undefined
        : this.optional('weather', () => this.fetchWeather(userId, date, now)),
    ]);
    return {
      inspiration: inspiration && { ...inspiration },
      weather: weather && { ...weather },
    };
  }

  private async optional<T>(
    what: string,
    load: () => Promise<T | undefined>,
  ): Promise<T | undefined> {
    try {
      return await load();
    } catch (error) {
      this.logger.warn(`Drafting without ${what}: ${formatError(error)}`);
      return undefined;
    }
  }

  private async pickInspiration(
    userId: string,
  ): Promise<EntryInspiration | undefined> {
    const { inspirationMode } = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { inspirationMode: true },
    });
    const past = await this.prisma.entry.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: NO_REPEAT_ENTRIES,
      select: { inspiration: true },
    });
    const recent = new Set(
      past.flatMap(
        (e) => (e.inspiration as EntryInspiration | null)?.text ?? [],
      ),
    );
    return (await this.inspiration.pick(inspirationMode, recent)) ?? undefined;
  }

  private async fetchWeather(
    userId: string,
    date: string,
    now: Date,
  ): Promise<EntryWeather | undefined> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        timezone: true,
        dayRolloverHour: true,
        weatherPlace: true,
        weatherLatitude: true,
        weatherLongitude: true,
        temperatureUnit: true,
      },
    });
    const { weatherPlace, weatherLatitude, weatherLongitude } = user;
    if (
      weatherPlace === null ||
      weatherLatitude === null ||
      weatherLongitude === null
    ) {
      return undefined;
    }
    // Before the rollover hour, the journal is still on the previous day.
    const journalNow = new Date(
      now.getTime() - user.dayRolloverHour * 3_600_000,
    );
    const isToday = localClock(journalNow, user.timezone).date === date;
    const report = await this.weather.getWeather(
      { latitude: weatherLatitude, longitude: weatherLongitude },
      date,
      isToday,
      user.temperatureUnit,
    );
    return { place: weatherPlace, ...report };
  }
}
