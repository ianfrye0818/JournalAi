import { Module } from '@nestjs/common';
import { SearchPlacesHandler } from './SearchPlaces/SearchPlaces.handler';
import { WeatherController } from './weather.controller';

@Module({
  controllers: [WeatherController],
  providers: [SearchPlacesHandler],
})
export class WeatherModule {}
