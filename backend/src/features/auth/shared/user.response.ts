import { ApiProperty } from '@nestjs/swagger';
import { InspirationMode, TemperatureUnit, type User } from '@prisma/generated';
import { WeatherLocation } from './weather-location';

export class UserResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'email' })
  email!: string;

  @ApiProperty({ example: 'UTC' })
  timezone!: string;

  @ApiProperty({ description: 'Local hour a new day starts', example: 4 })
  dayRolloverHour!: number;

  @ApiProperty({ description: 'Opted in to the monthly recap email' })
  monthlyRecap!: boolean;

  @ApiProperty({ description: 'Whether the AI keeps facts from past days' })
  memoryEnabled!: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Evening reminder, `HH:MM` in `timezone`; null when off',
  })
  reminderTime!: string | null;

  @ApiProperty({
    enum: InspirationMode,
    enumName: 'InspirationMode',
    description: 'What opens each new entry',
  })
  inspirationMode!: InspirationMode;

  @ApiProperty({
    type: WeatherLocation,
    nullable: true,
    description: 'Where the weather on new entries is for; null when off',
  })
  weatherLocation!: WeatherLocation | null;

  @ApiProperty({ enum: TemperatureUnit, enumName: 'TemperatureUnit' })
  temperatureUnit!: TemperatureUnit;

  @ApiProperty()
  createdAt!: Date;

  static from(user: User): UserResponse {
    return {
      id: user.id,
      email: user.email,
      timezone: user.timezone,
      dayRolloverHour: user.dayRolloverHour,
      monthlyRecap: user.monthlyRecap,
      memoryEnabled: user.memoryEnabled,
      reminderTime: user.reminderTime,
      inspirationMode: user.inspirationMode,
      weatherLocation:
        user.weatherPlace !== null &&
        user.weatherLatitude !== null &&
        user.weatherLongitude !== null
          ? {
              name: user.weatherPlace,
              latitude: user.weatherLatitude,
              longitude: user.weatherLongitude,
            }
          : null,
      temperatureUnit: user.temperatureUnit,
      createdAt: user.createdAt,
    };
  }
}
