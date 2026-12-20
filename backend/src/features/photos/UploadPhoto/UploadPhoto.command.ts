import { Command } from '@nestjs/cqrs';
import { UploadPhotoRequest } from './UploadPhoto.request';

export class UploadPhotoCommand extends Command<void> {
  constructor(
    public readonly userId: string,
    public readonly id: string,
    public readonly request: UploadPhotoRequest,
    /** Whatever the body parser produced; a Buffer only for `image/jpeg`. */
    public readonly file: unknown,
  ) {
    super();
  }
}
