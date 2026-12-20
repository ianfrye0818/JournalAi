import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaService } from '@src/services/prisma.service';
import { makeUser } from '../shared/user.fixture';
import { UpdateMeHandler } from './UpdateMe.handler';
import { UpdateMeCommand } from './UpdateMe.command';
import { UpdateMeRequest } from './UpdateMe.request';
describe('UpdateMe', () => {
  it('updates only the authenticated user and returns no password', async () => {
    const user = makeUser();
    const update = jest.fn().mockResolvedValue({ ...user, dayRolloverHour: 0 });
    const handler = new UpdateMeHandler({
      user: { update },
    } as unknown as PrismaService);
    const result = await handler.execute(
      new UpdateMeCommand(user.id, {
        dayRolloverHour: 0,
        timezone: 'America/New_York',
      }),
    );
    expect(update).toHaveBeenCalledWith({
      where: { id: user.id },
      data: { dayRolloverHour: 0, timezone: 'America/New_York' },
    });
    expect(result).not.toHaveProperty('passwordHash');
  });
  it('sets and clears the weather location', async () => {
    const user = makeUser();
    const update = jest.fn(({ data }: { data: object }) =>
      Promise.resolve({ ...user, ...data }),
    );
    const handler = new UpdateMeHandler({
      user: { update },
    } as unknown as PrismaService);
    const weatherLocation = {
      name: 'Nashville',
      latitude: 36.1,
      longitude: -86.7,
    };
    const set = await handler.execute(
      new UpdateMeCommand(user.id, { weatherLocation }),
    );
    expect(set.weatherLocation).toEqual(weatherLocation);
    const cleared = await handler.execute(
      new UpdateMeCommand(user.id, { weatherLocation: null }),
    );
    expect(cleared.weatherLocation).toBeNull();
    expect(update).toHaveBeenLastCalledWith({
      where: { id: user.id },
      data: {
        weatherPlace: null,
        weatherLatitude: null,
        weatherLongitude: null,
      },
    });
  });
  it('validates the quote and weather settings', async () => {
    const errors = async (body: object) =>
      (await validate(plainToInstance(UpdateMeRequest, body))).length;
    const place = { name: 'Nashville', latitude: 36.1, longitude: -86.7 };
    expect(await errors({ weatherLocation: place })).toBe(0);
    expect(await errors({ weatherLocation: null })).toBe(0);
    expect(await errors({ inspirationMode: 'verse' })).toBe(0);
    expect(await errors({ weatherLocation: { ...place, latitude: 91 } })).toBe(
      1,
    );
    expect(await errors({ weatherLocation: { name: 'x' } })).toBe(1);
    expect(await errors({ inspirationMode: 'poem' })).toBe(1);
    expect(await errors({ temperatureUnit: 'kelvin' })).toBe(1);
  });
  it('rejects invalid hours and timezones', async () => {
    for (const data of [
      { dayRolloverHour: -1 },
      { dayRolloverHour: 24 },
      { dayRolloverHour: 4.5 },
      { timezone: 'nonsense' },
    ]) {
      expect(
        (await validate(Object.assign(new UpdateMeRequest(), data))).length,
      ).toBeGreaterThan(0);
    }
    expect(
      await validate(
        Object.assign(new UpdateMeRequest(), {
          dayRolloverHour: 0,
          timezone: 'America/New_York',
        }),
      ),
    ).toEqual([]);
  });
});
