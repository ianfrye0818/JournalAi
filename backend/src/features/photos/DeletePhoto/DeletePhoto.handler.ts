import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { PhotoStorage } from '@src/services/photo-storage.service';
import { PrismaService } from '@src/services/prisma.service';
import { photoKey } from '../shared/photo';
import { DeletePhotoCommand } from './DeletePhoto.command';

/**
 * Deletes the file, then the row, so a failure in between can be retried. The file goes even
 * without a row: an upload may have stopped halfway.
 */
@CommandHandler(DeletePhotoCommand)
export class DeletePhotoHandler implements ICommandHandler<DeletePhotoCommand> {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: PhotoStorage,
  ) {}

  async execute({ userId, id }: DeletePhotoCommand): Promise<void> {
    await this.storage.delete(photoKey(userId, id));
    await this.prisma.photo.deleteMany({ where: { id, userId } });
  }
}
