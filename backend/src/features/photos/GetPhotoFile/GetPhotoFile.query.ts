import { Query } from '@nestjs/cqrs';

export class GetPhotoFileQuery extends Query<Buffer> {
  constructor(
    public readonly userId: string,
    public readonly id: string,
  ) {
    super();
  }
}
