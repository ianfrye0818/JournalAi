import { InspirationMode, TemperatureUnit } from '@prisma/generated';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsTimeZone,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { WeatherLocation } from '../shared/weather-location';
export class UpdateMeRequest {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(23)
  dayRolloverHour?: number;
  @IsOptional()
  @IsTimeZone()
  timezone?: string;
  @IsOptional()
  @IsBoolean()
  monthlyRecap?: boolean;
  @IsOptional()
  @IsBoolean()
  memoryEnabled?: boolean;
  /** `HH:MM` in the account's timezone; null turns the reminder off. */
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  reminderTime?: string | null;
  @IsOptional()
  @IsEnum(InspirationMode)
  inspirationMode?: InspirationMode;
  /** Null leaves the weather off new entries. */
  @IsOptional()
  @ValidateNested()
  @Type(() => WeatherLocation)
  weatherLocation?: WeatherLocation | null;
  @IsOptional()
  @IsEnum(TemperatureUnit)
  temperatureUnit?: TemperatureUnit;
}
