import { Query } from '@nestjs/cqrs';
import { ListPhotosResponse } from './ListPhotos.response';

export class ListPhotosQuery extends Query<ListPhotosResponse> {
  constructor(public readonly userId: string) {
    super();
  }
}
