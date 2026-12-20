import { ApiProperty } from '@nestjs/swagger';
import type { Entry } from '@prisma/generated';
import { EntryInspiration, EntryWeather } from './entry-extras';

export class EntryResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  title!: string | null;

  @ApiProperty({ description: 'The user-edited entry' })
  body!: string;

  @ApiProperty({ description: 'What the AI originally wrote' })
  aiDraft!: string;

  @ApiProperty({ type: [String] })
  tags!: string[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Short impression of how the day felt',
    example: 'tired but hopeful',
  })
  mood!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Model that wrote aiDraft',
  })
  model!: string | null;

  @ApiProperty({ type: EntryInspiration, nullable: true })
  inspiration!: EntryInspiration | null;

  @ApiProperty({ type: EntryWeather, nullable: true })
  weather!: EntryWeather | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;

  static from(entry: Entry): EntryResponse {
    return {
      id: entry.id,
      title: entry.title,
      body: entry.body,
      aiDraft: entry.aiDraft,
      tags: entry.tags,
      mood: entry.mood,
      model: entry.model,
      inspiration: (entry.inspiration ?? null) as EntryInspiration | null,
      weather: (entry.weather ?? null) as EntryWeather | null,
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
    };
  }
}
