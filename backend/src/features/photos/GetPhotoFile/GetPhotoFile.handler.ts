import { NotFoundException } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { PhotoStorage } from '@src/services/photo-storage.service';
import { PrismaService } from '@src/services/prisma.service';
import { photoKey } from '../shared/photo';
import { GetPhotoFileQuery } from './GetPhotoFile.query';

@QueryHandler(GetPhotoFileQuery)
export class GetPhotoFileHandler implements IQueryHandler<GetPhotoFileQuery> {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: PhotoStorage,
  ) {}

  async execute({ userId, id }: GetPhotoFileQuery): Promise<Buffer> {
    const photo = await this.prisma.photo.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    const file = photo && (await this.storage.get(photoKey(userId, id)));
    if (!file) throw new NotFoundException('Photo not found');
    return file;
  }
}
