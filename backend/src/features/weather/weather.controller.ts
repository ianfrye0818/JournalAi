import { Controller, Get, Query } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { ApiBadGatewayResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { SearchPlacesQuery } from './SearchPlaces/SearchPlaces.query';
import { SearchPlacesRequest } from './SearchPlaces/SearchPlaces.request';
import { SearchPlacesResponse } from './SearchPlaces/SearchPlaces.response';

@ApiTags('Weather')
@Controller('weather')
export class WeatherController {
  constructor(private readonly queryBus: QueryBus) {}

  @Get('places')
  @ApiOkResponse({ type: [SearchPlacesResponse] })
  @ApiBadGatewayResponse({ description: 'The place search is unavailable' })
  places(@Query() query: SearchPlacesRequest): Promise<SearchPlacesResponse[]> {
    return this.queryBus.execute(new SearchPlacesQuery(query));
  }
}
