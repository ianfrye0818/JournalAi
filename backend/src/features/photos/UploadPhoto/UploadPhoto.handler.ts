import {
  ConflictException,
  ServiceUnavailableException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Prisma } from '@prisma/generated';
import { localDateToDb } from '@src/features/snippets/shared/local-date';
import { PhotoStorage } from '@src/services/photo-storage.service';
import { PrismaService } from '@src/services/prisma.service';
import { photoKey } from '../shared/photo';
import { UploadPhotoCommand } from './UploadPhoto.command';

const isJpeg = (file: unknown): file is Buffer =>
  Buffer.isBuffer(file) &&
  file.length > 3 &&
  file[0] === 0xff &&
  file[1] === 0xd8 &&
  file[2] === 0xff;

/**
 * Stores one photo. Idempotent on the device's id, so a device that missed the answer can send it
 * again. The file goes first: a row always has its file.
 */
@CommandHandler(UploadPhotoCommand)
export class UploadPhotoHandler implements ICommandHandler<UploadPhotoCommand> {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: PhotoStorage,
  ) {}

  async execute({
    userId,
    id,
    request,
    file,
  }: UploadPhotoCommand): Promise<void> {
    if (!this.storage.enabled) {
      throw new ServiceUnavailableException('Photo storage isn’t set up yet');
    }
    if (!isJpeg(file)) {
      throw new UnsupportedMediaTypeException('Send the photo as a JPEG');
    }
    if (await this.isStored(userId, id)) return;

    await this.storage.put(photoKey(userId, id), file);

    const date = localDateToDb(request.localDate);
    const session = await this.prisma.dailySession.upsert({
      where: { userId_date: { userId, date } },
      create: { userId, date },
      update: {},
      select: { id: true },
    });
    try {
      await this.prisma.photo.create({
        data: {
          id,
          userId,
          sessionId: session.id,
          addedAt: request.addedAt,
          width: request.width,
          height: request.height,
          size: file.length,
        },
      });
    } catch (error) {
      // The same upload, sent twice at once.
      if (!isUniqueViolation(error) || !(await this.isStored(userId, id))) {
        throw error;
      }
    }
  }

  private async isStored(userId: string, id: string): Promise<boolean> {
    const photo = await this.prisma.photo.findUnique({
      where: { id },
      select: { userId: true },
    });
    if (photo && photo.userId !== userId) {
      throw new ConflictException('This photo id is taken');
    }
    return photo !== null;
  }
}

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';
