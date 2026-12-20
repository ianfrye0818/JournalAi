import { BadGatewayException, Logger } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { formatError } from '@src/lib/utils';
import { WeatherService } from '@src/services/weather.service';
import { SearchPlacesQuery } from './SearchPlaces.query';
import { SearchPlacesResponse } from './SearchPlaces.response';

/** Finds places by name or postcode, for choosing the weather location in Settings. */
@QueryHandler(SearchPlacesQuery)
export class SearchPlacesHandler implements IQueryHandler<SearchPlacesQuery> {
  private readonly logger = new Logger(SearchPlacesHandler.name);

  constructor(private readonly weather: WeatherService) {}

  async execute({
    request,
  }: SearchPlacesQuery): Promise<SearchPlacesResponse[]> {
    try {
      return await this.weather.searchPlaces(request.q);
    } catch (error) {
      this.logger.warn(`Place search failed: ${formatError(error)}`);
      throw new BadGatewayException(
        'Couldn’t search for places right now. Try again in a minute.',
      );
    }
  }
}
