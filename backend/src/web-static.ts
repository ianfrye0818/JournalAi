import type { NestExpressApplication } from '@nestjs/platform-express';
import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { join, sep } from 'node:path';

// Everything the app loads is its own. Inline styles are needed by the UI libraries.
const CSP = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/**
 * Serves the built web app from `dir` on the API's own origin. Hashed assets are cached for a
 * year; the shell and service worker are revalidated so updates reach installed PWAs.
 */
export function serveWeb(app: NestExpressApplication, dir: string): void {
  const index = join(dir, 'index.html');
  const assets = join(dir, 'assets') + sep;
  const isApi = (req: Request) => /^\/api(\/|$)/.test(req.path);

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!isApi(req)) {
      res.setHeader('Content-Security-Policy', CSP);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'no-referrer');
    }
    next();
  });
  app.use(
    express.static(dir, {
      index: false,
      // Validators come from size and time, which two builds can share; a wrong 304 would hide an
      // update. Hashed files never revalidate and the rest are small, so always send them.
      etag: false,
      lastModified: false,
      setHeaders: (res, path) => {
        res.setHeader(
          'Cache-Control',
          path.startsWith(assets)
            ? 'public, max-age=31536000, immutable'
            : 'no-cache',
        );
      },
    }),
  );
  // A build file that's gone (an old tab after a deploy) is a 404, not the app shell as a script.
  app.use('/assets', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.sendStatus(404);
  });
  // Client-side routes (/days, /day/2026-12-19…) get the app shell; /api stays Nest's.
  app.use((req: Request, res: Response, next: NextFunction) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || isApi(req)) {
      return next();
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(index, { etag: false, lastModified: false });
  });
}
