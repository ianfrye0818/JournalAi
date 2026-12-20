import { Query } from '@nestjs/cqrs';
import { ListInvitesResponse } from './ListInvites.response';

export class ListInvitesQuery extends Query<ListInvitesResponse> {
  constructor(public readonly userId: string) {
    super();
  }
}
