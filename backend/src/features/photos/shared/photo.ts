import { ApiProperty } from '@nestjs/swagger';
import type { Photo } from '@prisma/generated';
import { IsUUID } from 'class-validator';
import { dbToLocalDate } from '@src/features/snippets/shared/local-date';

/** Largest upload. Devices resize first, to well under a tenth of this. */
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

/** Where a photo's file is in the bucket. The user comes from the session, never the request. */
export const photoKey = (userId: string, id: string) => `${userId}/${id}.jpg`;

export class PhotoIdParams {
  @ApiProperty({ format: 'uuid', description: 'Generated on the device' })
  @IsUUID()
  id!: string;
}

export class PhotoResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: '2026-12-20' })
  localDate!: string;

  @ApiProperty()
  addedAt!: Date;

  @ApiProperty()
  width!: number;

  @ApiProperty()
  height!: number;

  static from(photo: Photo & { Session: { date: Date } }): PhotoResponse {
    return {
      id: photo.id,
      localDate: dbToLocalDate(photo.Session.date),
      addedAt: photo.addedAt,
      width: photo.width,
      height: photo.height,
    };
  }
}
