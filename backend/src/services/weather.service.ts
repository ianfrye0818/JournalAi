import { Injectable } from '@nestjs/common';
import type { TemperatureUnit } from '@prisma/generated';
import z from 'zod';

const TIMEOUT_MS = 8_000;

const geocodingSchema = z.object({
  // Missing, not empty, when nothing matches.
  results: z
    .array(
      z.object({
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        admin1: z.string().optional(),
        country: z.string().optional(),
      }),
    )
    .default([]),
});

const forecastSchema = z.object({
  current: z
    .object({ temperature_2m: z.number(), weather_code: z.number() })
    .optional(),
  daily: z.object({
    weather_code: z.array(z.number()).min(1),
    temperature_2m_max: z.array(z.number()).min(1),
    temperature_2m_min: z.array(z.number()).min(1),
  }),
});

export type Place = { name: string; latitude: number; longitude: number };

export type WeatherReport = {
  /** WMO weather code. */
  code: number;
  condition: string;
  /** The temperature right now; null when reporting on a past day. */
  temperature: number | null;
  high: number;
  low: number;
  unit: TemperatureUnit;
};

/** WMO weather codes, as Open-Meteo documents them. */
export function describeWeather(code: number): string {
  if (code === 0) return 'Clear';
  if (code === 1) return 'Mostly clear';
  if (code === 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Fog';
  if (code >= 51 && code <= 55) return 'Drizzle';
  if (code === 56 || code === 57) return 'Freezing drizzle';
  if (code >= 61 && code <= 65) return 'Rain';
  if (code === 66 || code === 67) return 'Freezing rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Rain showers';
  if (code === 85 || code === 86) return 'Snow showers';
  if (code >= 95) return 'Thunderstorms';
  return 'Unknown';
}

/** Weather and place search from Open-Meteo, which needs no key. It only ever sees coordinates. */
@Injectable()
export class WeatherService {
  async searchPlaces(query: string): Promise<Place[]> {
    // The search matches place names and postcodes only, so "Nashville, TN" would find nothing.
    const name = query.split(',')[0].trim();
    if (name.length < 2) return [];
    const params = new URLSearchParams({ name, count: '10', language: 'en' });
    const { results } = geocodingSchema.parse(
      await this.getJson(
        `https://geocoding-api.open-meteo.com/v1/search?${params}`,
      ),
    );
    return results.map(({ name, admin1, country, latitude, longitude }) => ({
      name: [...new Set([name, admin1, country])].filter(Boolean).join(', '),
      latitude,
      longitude,
    }));
  }

  /**
   * The weather on `date` (`YYYY-MM-DD`), plus the temperature now when `isToday`. Reaches back
   * about three months; throws for days older than that.
   */
  async getWeather(
    { latitude, longitude }: Omit<Place, 'name'>,
    date: string,
    isToday: boolean,
    unit: TemperatureUnit,
  ): Promise<WeatherReport> {
    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      daily: 'weather_code,temperature_2m_max,temperature_2m_min',
      temperature_unit: unit,
      timezone: 'auto',
      start_date: date,
      end_date: date,
    });
    if (isToday) params.set('current', 'temperature_2m,weather_code');
    const { current, daily } = forecastSchema.parse(
      await this.getJson(`https://api.open-meteo.com/v1/forecast?${params}`),
    );
    const code = current?.weather_code ?? daily.weather_code[0];
    return {
      code,
      condition: describeWeather(code),
      temperature: current ? Math.round(current.temperature_2m) : null,
      high: Math.round(daily.temperature_2m_max[0]),
      low: Math.round(daily.temperature_2m_min[0]),
      unit,
    };
  }

  private async getJson(url: string): Promise<unknown> {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`Open-Meteo answered HTTP ${response.status}`);
    }
    return response.json();
  }
}
