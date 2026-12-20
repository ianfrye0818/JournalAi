import { describeWeather, WeatherService } from './weather.service';

const NASHVILLE = { latitude: 36.16, longitude: -86.78 };
const daily = {
  weather_code: [3],
  temperature_2m_max: [45.4],
  temperature_2m_min: [26.6],
};

describe(WeatherService, () => {
  const service = new WeatherService();
  let fetchMock: jest.SpyInstance;
  const respond = (body: unknown, status = 200) =>
    fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));
  const requested = () =>
    new URL((fetchMock.mock.calls[0] as [string])[0]).searchParams;

  beforeEach(() => {
    fetchMock = jest.spyOn(globalThis, 'fetch');
  });
  afterEach(() => fetchMock.mockRestore());

  it('reports the weather now for today', async () => {
    respond({ current: { temperature_2m: 40.2, weather_code: 0 }, daily });
    await expect(
      service.getWeather(NASHVILLE, '2026-12-20', true, 'fahrenheit'),
    ).resolves.toEqual({
      code: 0,
      condition: 'Clear',
      temperature: 40,
      high: 45,
      low: 27,
      unit: 'fahrenheit',
    });
    expect(requested().get('start_date')).toBe('2026-12-20');
    expect(requested().get('temperature_unit')).toBe('fahrenheit');
  });

  it("uses the day's own weather for a past day", async () => {
    respond({ daily });
    await expect(
      service.getWeather(NASHVILLE, '2026-12-18', false, 'celsius'),
    ).resolves.toMatchObject({ condition: 'Overcast', temperature: null });
    expect(requested().has('current')).toBe(false);
  });

  it('throws on an error response', async () => {
    respond({ error: true }, 400);
    await expect(
      service.getWeather(NASHVILLE, '2020-01-01', false, 'celsius'),
    ).rejects.toThrow('HTTP 400');
  });

  it('searches by the part before a comma and names the region', async () => {
    respond({
      results: [
        {
          name: 'Nashville',
          ...NASHVILLE,
          admin1: 'Tennessee',
          country: 'United States',
        },
      ],
    });
    await expect(service.searchPlaces('Nashville, TN')).resolves.toEqual([
      { name: 'Nashville, Tennessee, United States', ...NASHVILLE },
    ]);
    expect(requested().get('name')).toBe('Nashville');
  });

  it('finds nothing without failing', async () => {
    respond({ generationtime_ms: 1 });
    await expect(service.searchPlaces('zzzzzz')).resolves.toEqual([]);
  });

  it('describes weather codes', () => {
    expect([2, 45, 53, 63, 75, 81, 86, 96].map(describeWeather)).toEqual([
      'Partly cloudy',
      'Fog',
      'Drizzle',
      'Rain',
      'Snow',
      'Rain showers',
      'Snow showers',
      'Thunderstorms',
    ]);
  });
});
