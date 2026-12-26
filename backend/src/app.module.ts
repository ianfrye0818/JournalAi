import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CqrsModule } from '@nestjs/cqrs';
import { ScheduleModule } from '@nestjs/schedule';
import { AuthModule } from './features/auth/auth.module';
import { DaysModule } from './features/days/days.module';
import { EntriesModule } from './features/entries/entries.module';
import { HealthModule } from './features/health/health.module';
import { MemoriesModule } from './features/memories/memories.module';
import { MonthlySummaryModule } from './features/monthly-summary/monthly-summary.module';
import { PhotosModule } from './features/photos/photos.module';
import { PushModule } from './features/push/push.module';
import { QuestionsModule } from './features/questions/questions.module';
import { SnippetsModule } from './features/snippets/snippets.module';
import { StyleProfileModule } from './features/style-profile/style-profile.module';
import { WeatherModule } from './features/weather/weather.module';
import { AuthGuard } from './guards/auth.guard';
import { CustomConfigModule } from './services/configService/config.module';
import { configSchema } from './services/configService/config.schema';
import { GlobalServicesModule } from './services/globalservices.module';

@Module({
  imports: [
    CustomConfigModule.forRoot({
      schema: configSchema,
    }),
    ScheduleModule.forRoot(),
    CqrsModule.forRoot(),
    GlobalServicesModule,
    HealthModule,
    SnippetsModule,
    DaysModule,
    EntriesModule,
    QuestionsModule,
    AuthModule,
    StyleProfileModule,
    MonthlySummaryModule,
    MemoriesModule,
    PushModule,
    PhotosModule,
    WeatherModule,
  ],
  controllers: [],
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
