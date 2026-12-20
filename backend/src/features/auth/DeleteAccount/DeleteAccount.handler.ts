import { Logger } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { photoKey } from '@src/features/photos/shared/photo';
import { PhotoStorage } from '@src/services/photo-storage.service';
import { PrismaService } from '@src/services/prisma.service';
import { TokenService } from '@src/services/token.service';
import { DeleteAccountCommand } from './DeleteAccount.command';

/** Photo files deleted at once. */
const BATCH = 10;

@CommandHandler(DeleteAccountCommand)
export class DeleteAccountHandler implements ICommandHandler<DeleteAccountCommand> {
  private readonly logger = new Logger(DeleteAccountHandler.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly photos: PhotoStorage,
  ) {}
  async execute({ userId }: DeleteAccountCommand): Promise<void> {
    // First: once the rows are gone, nothing says which files were theirs. Retryable if R2 fails.
    await this.deletePhotoFiles(userId);
    // Then revoke: Redis failure leaves the account intact and the request retryable.
    await this.tokens.revokeAll(userId);
    await this.prisma.user.delete({ where: { id: userId } });
  }

  private async deletePhotoFiles(userId: string): Promise<void> {
    const rows = await this.prisma.photo.findMany({
      where: { userId },
      select: { id: true },
    });
    if (rows.length > 0 && !this.photos.enabled) {
      // R2 was turned off after use. That shouldn't trap anyone in their account.
      this.logger.warn(
        `Left ${rows.length} photo files in R2 under ${userId}/`,
      );
      return;
    }
    for (let i = 0; i < rows.length; i += BATCH) {
      await Promise.all(
        rows
          .slice(i, i + BATCH)
          .map(({ id }) => this.photos.delete(photoKey(userId, id))),
      );
    }
  }
}
