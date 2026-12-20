import { ApiProperty } from '@nestjs/swagger';
import { TemperatureUnit } from '@prisma/generated';

/** Stored in `Entry.inspiration`. */
export class EntryInspiration {
  @ApiProperty({ enum: ['quote', 'verse'] })
  kind!: 'quote' | 'verse';

  @ApiProperty()
  text!: string;

  @ApiProperty({ description: 'Who said it, or the verse reference' })
  source!: string;
}

/** Stored in `Entry.weather`: what it was like when the entry was first drafted. */
export class EntryWeather {
  @ApiProperty({ example: 'Nashville, Tennessee, United States' })
  place!: string;

  @ApiProperty({ description: 'WMO weather code' })
  code!: number;

  @ApiProperty({ example: 'Partly cloudy' })
  condition!: string;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Temperature at drafting time; null when drafting a past day',
  })
  temperature!: number | null;

  @ApiProperty()
  high!: number;

  @ApiProperty()
  low!: number;

  @ApiProperty({ enum: TemperatureUnit, enumName: 'TemperatureUnit' })
  unit!: TemperatureUnit;
}
