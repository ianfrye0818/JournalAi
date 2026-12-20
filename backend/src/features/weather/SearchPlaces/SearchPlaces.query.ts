import { Query } from '@nestjs/cqrs';
import { SearchPlacesRequest } from './SearchPlaces.request';
import { SearchPlacesResponse } from './SearchPlaces.response';

export class SearchPlacesQuery extends Query<SearchPlacesResponse[]> {
  constructor(public readonly request: SearchPlacesRequest) {
    super();
  }
}
