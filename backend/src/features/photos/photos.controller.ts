import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Put,
  Query,
  Req,
  StreamableFile,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import {
  ApiConsumes,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiProduces,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import {
  CurrentUser,
  type AuthUser,
} from '@src/decorators/current-user.decorator';
import { DeletePhotoCommand } from './DeletePhoto/DeletePhoto.command';
import { GetPhotoFileQuery } from './GetPhotoFile/GetPhotoFile.query';
import { ListPhotosQuery } from './ListPhotos/ListPhotos.query';
import { ListPhotosResponse } from './ListPhotos/ListPhotos.response';
import { PhotoIdParams } from './shared/photo';
import { UploadPhotoCommand } from './UploadPhoto/UploadPhoto.command';
import { UploadPhotoRequest } from './UploadPhoto/UploadPhoto.request';

@ApiTags('Photos')
@Controller('photos')
export class PhotosController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get()
  @ApiOkResponse({ type: ListPhotosResponse })
  list(@CurrentUser() user: AuthUser): Promise<ListPhotosResponse> {
    return this.queryBus.execute(new ListPhotosQuery(user.id));
  }

  @Put(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiConsumes('image/jpeg')
  @ApiNoContentResponse()
  @ApiServiceUnavailableResponse({ description: 'R2 is not configured' })
  async upload(
    @CurrentUser() user: AuthUser,
    @Param() { id }: PhotoIdParams,
    @Query() query: UploadPhotoRequest,
    @Req() req: Request,
  ): Promise<void> {
    await this.commandBus.execute(
      new UploadPhotoCommand(user.id, id, query, req.body),
    );
  }

  @Get(':id/file')
  @ApiProduces('image/jpeg')
  @Header('X-Content-Type-Options', 'nosniff')
  // Devices keep their own copy, which signing out clears; the browser's cache would outlive it.
  @Header('Cache-Control', 'private, no-store')
  async file(
    @CurrentUser() user: AuthUser,
    @Param() { id }: PhotoIdParams,
  ): Promise<StreamableFile> {
    const file = await this.queryBus.execute(
      new GetPhotoFileQuery(user.id, id),
    );
    return new StreamableFile(file, { type: 'image/jpeg' });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @ApiServiceUnavailableResponse({ description: 'R2 is not configured' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param() { id }: PhotoIdParams,
  ): Promise<void> {
    await this.commandBus.execute(new DeletePhotoCommand(user.id, id));
  }
}
