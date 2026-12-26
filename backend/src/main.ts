import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module';
import {
  createCorsOptions,
  createGlobalFilters,
  createOpenApiConfig,
  createValidationPipe,
} from './config';
import { MAX_PHOTO_BYTES } from './features/photos/shared/photo';
import { AppLogger } from './services/applogger.service';
import { ConfigService } from './services/configService/config.service';
import { serveWeb } from './web-static';

const logger = new AppLogger('JournalAI');

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    snapshot: true,
    forceCloseConnections: true,
  });

  app.setGlobalPrefix('api');
  // Behind a reverse proxy on a private network: read the client IP from X-Forwarded-For, so the
  // sign-in rate limit isn't shared by everyone. Public addresses can't spoof it.
  app.set('trust proxy', ['loopback', 'linklocal', 'uniquelocal']);
  // Snippet sync batches (up to 200 snippets) outgrow the 100kb default.
  app.useBodyParser('json', { limit: '2mb' });
  app.useBodyParser('raw', { type: 'image/jpeg', limit: MAX_PHOTO_BYTES });

  const configService = app.get(ConfigService);
  const port = configService.get('PORT') ?? 3000;
  const isDev = configService.get('NODE_ENV') === 'development';

  if (isDev) {
    app.use((req: Request, _: Response, next: NextFunction) => {
      logger.log({
        params: JSON.stringify(req.params),
        query: JSON.stringify(req.query),
        body: Buffer.isBuffer(req.body)
          ? `[${req.body.length} bytes]`
          : JSON.stringify(req.body, (key: string, value: unknown) =>
              key === 'password' ? '[redacted]' : value,
            ),
        path: req.path,
        method: req.method,
        ip: req.ip,
        userAgent: req.headers['user-agent'],
        timestamp: new Date().toISOString(),
      });
      return next();
    });
  }

  app.enableCors(createCorsOptions(configService));
  app.useGlobalPipes(createValidationPipe());
  createOpenApiConfig(configService, app);
  createGlobalFilters(app);
  const webDist = configService.getAll().WEB_DIST;
  if (webDist) serveWeb(app, webDist);
  await app.listen(port, () => {
    logger.log(`Server is running on ${port}`);
    logger.log(`Swagger is running on ${port}/api`);
  });
}
bootstrap();
