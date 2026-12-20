import { ApiProperty } from '@nestjs/swagger';
import {
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

/** Where the weather on each entry is for. */
export class WeatherLocation {
  @ApiProperty({ example: 'Nashville, Tennessee, United States' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;

  @ApiProperty({ example: 36.16589 })
  @IsNumber()
  @IsLatitude()
  latitude!: number;

  @ApiProperty({ example: -86.78444 })
  @IsNumber()
  @IsLongitude()
  longitude!: number;
}
