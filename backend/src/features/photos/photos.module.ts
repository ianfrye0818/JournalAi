import { Module } from '@nestjs/common';
import { DeletePhotoHandler } from './DeletePhoto/DeletePhoto.handler';
import { GetPhotoFileHandler } from './GetPhotoFile/GetPhotoFile.handler';
import { ListPhotosHandler } from './ListPhotos/ListPhotos.handler';
import { PhotosController } from './photos.controller';
import { UploadPhotoHandler } from './UploadPhoto/UploadPhoto.handler';

@Module({
  controllers: [PhotosController],
  providers: [
    ListPhotosHandler,
    UploadPhotoHandler,
    GetPhotoFileHandler,
    DeletePhotoHandler,
  ],
})
export class PhotosModule {}
