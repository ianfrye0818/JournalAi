import { Global, Module } from '@nestjs/common';
import { AnthropicService } from './anthropic.service';
import { AppLogger } from './applogger.service';
import { EmailService } from './email.service';
import { InspirationService } from './inspiration.service';
import { PhotoStorage } from './photo-storage.service';
import { PrismaService } from './prisma.service';
import { RedisService } from './redis.service';
import { TokenService } from './token.service';
import { WeatherService } from './weather.service';

// ConfigService is provided globally by CustomConfigModule (registered in AppModule).
@Global()
@Module({
  providers: [
    AnthropicService,
    AppLogger,
    EmailService,
    InspirationService,
    PhotoStorage,
    PrismaService,
    RedisService,
    TokenService,
    WeatherService,
  ],
  exports: [
    AnthropicService,
    AppLogger,
    EmailService,
    InspirationService,
    PhotoStorage,
    PrismaService,
    RedisService,
    TokenService,
    WeatherService,
  ],
})
export class GlobalServicesModule {}
