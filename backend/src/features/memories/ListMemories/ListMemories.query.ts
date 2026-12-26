import { Query } from '@nestjs/cqrs';
import { ListMemoriesResponse } from './ListMemories.response';

export class ListMemoriesQuery extends Query<ListMemoriesResponse> {
  constructor(public readonly userId: string) {
    super();
  }
}
