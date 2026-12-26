import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { PhotoStorage } from '@src/services/photo-storage.service';
import { PrismaService } from '@src/services/prisma.service';
import { PhotoResponse } from '../shared/photo';
import { ListPhotosQuery } from './ListPhotos.query';
import { ListPhotosResponse } from './ListPhotos.response';

/** Every uploaded photo, without the files. Devices compare it with what they have. */
@QueryHandler(ListPhotosQuery)
export class ListPhotosHandler implements IQueryHandler<ListPhotosQuery> {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: PhotoStorage,
  ) {}

  async execute({ userId }: ListPhotosQuery): Promise<ListPhotosResponse> {
    const photos = await this.prisma.photo.findMany({
      where: { userId },
      include: { Session: { select: { date: true } } },
      orderBy: { addedAt: 'asc' },
    });
    return {
      enabled: this.storage.enabled,
      photos: photos.map((photo) => PhotoResponse.from(photo)),
    };
  }
}
