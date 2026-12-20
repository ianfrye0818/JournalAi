import type { InspirationService } from '@src/services/inspiration.service';
import type { PrismaService } from '@src/services/prisma.service';
import type { WeatherService } from '@src/services/weather.service';
import { makeUser } from '@src/features/auth/shared/user.fixture';
import { EntryExtrasService } from './entry-extras.service';

const VERSE = { kind: 'verse', text: 'Be still', source: 'Psalm 46:10' };
const REPORT = {
  code: 0,
  condition: 'Clear',
  temperature: 40,
  high: 45,
  low: 27,
  unit: 'fahrenheit',
};

describe(EntryExtrasService, () => {
  const prisma = {
    user: { findUniqueOrThrow: jest.fn() },
    entry: { findMany: jest.fn() },
  };
  const inspiration = { pick: jest.fn() };
  const weather = { getWeather: jest.fn() };
  const service = new EntryExtrasService(
    prisma as unknown as PrismaService,
    inspiration as unknown as InspirationService,
    weather as unknown as WeatherService,
  );
  const user = makeUser({
    timezone: 'America/Chicago',
    weatherPlace: 'Nashville',
    weatherLatitude: 36.1,
    weatherLongitude: -86.7,
  });
  const noon = new Date('2026-12-20T18:00:00Z');

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.user.findUniqueOrThrow.mockResolvedValue(user);
    prisma.entry.findMany.mockResolvedValue([
      { inspiration: { ...VERSE, text: 'Seen' } },
      { inspiration: null },
    ]);
    inspiration.pick.mockResolvedValue(VERSE);
    weather.getWeather.mockResolvedValue(REPORT);
  });

  const isToday = () =>
    (weather.getWeather.mock.calls[0] as [unknown, string, boolean])[2];

  it('collects both, avoiding recent quotes', async () => {
    await expect(
      service.collect(user.id, '2026-12-20', null, noon),
    ).resolves.toEqual({
      inspiration: VERSE,
      weather: { place: 'Nashville', ...REPORT },
    });
    expect(inspiration.pick).toHaveBeenCalledWith('either', new Set(['Seen']));
    expect(isToday()).toBe(true);
  });

  it('counts the hours before the rollover as the day before', async () => {
    const oneAm = new Date('2026-12-21T07:00:00Z');
    await service.collect(user.id, '2026-12-20', null, oneAm);
    expect(isToday()).toBe(true);
  });

  it('does not use the current weather for a past day', async () => {
    await service.collect(user.id, '2026-12-18', null, noon);
    expect(isToday()).toBe(false);
  });

  it('keeps what the entry already has', async () => {
    await expect(
      service.collect(
        user.id,
        '2026-12-20',
        { inspiration: VERSE, weather: REPORT },
        noon,
      ),
    ).resolves.toEqual({});
    expect(inspiration.pick).not.toHaveBeenCalled();
    expect(weather.getWeather).not.toHaveBeenCalled();
  });

  it('skips the weather without a location', async () => {
    prisma.user.findUniqueOrThrow.mockResolvedValue(makeUser());
    const extras = await service.collect(user.id, '2026-12-20', null, noon);
    expect(extras.weather).toBeUndefined();
    expect(weather.getWeather).not.toHaveBeenCalled();
  });

  it('still resolves when everything fails', async () => {
    prisma.entry.findMany.mockRejectedValue(new Error('down'));
    weather.getWeather.mockRejectedValue(new Error('down'));
    await expect(
      service.collect(user.id, '2026-12-20', null, noon),
    ).resolves.toEqual({});
  });
});
