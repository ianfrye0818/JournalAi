import z from 'zod';

export const configSchema = z.object({
  // GENERAL
  NODE_ENV: z.enum(['development', 'production', 'staging']),
  PORT: z.coerce.number(),
  API_URL: z.url(),
  FRONTEND_URL: z.url().optional(),

  // DATABASE
  DATABASE_URL: z.string(),

  // EMAIL
  RESEND_API_KEY: z.string().min(1).optional(),
  FROM_EMAIL: z.email().optional(),

  // REDIS
  REDIS_HOST: z.string(),
  REDIS_PORT: z.coerce.number(),
  REDIS_PASSWORD: z.string().optional(),

  // AI
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL: z.string().default('claude-sonnet-5-5'),
  // Cheaper model for background work: picking memories out of finished days.
  ANTHROPIC_SMALL_MODEL: z.string().default('claude-haiku-5-5'),

  // SIGN-UP. Accounts need an invite link (the first one doesn't), since every account can spend
  // AI credits. ADMIN_EMAILS (comma-separated) can make links; REGISTRATION_OPEN lets anyone in.
  REGISTRATION_OPEN: z.stringbool().default(false),
  ADMIN_EMAILS: z
    .string()
    .default('')
    .transform((list) =>
      list
        .split(',')
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    ),

  // WEB PUSH (evening reminders). Without both keys, reminders are off.
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),

  // PHOTOS (Cloudflare R2). Without all four, photos stay on the device that added them.
  R2_ACCOUNT_ID: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  // Only for a bucket with a jurisdiction (https://<account>.eu.r2.cloudflarestorage.com).
  R2_ENDPOINT: z.string().optional(),

  // Folder of the built web app; when set, the API serves it on its own origin.
  WEB_DIST: z.string().optional(),
});
export type AppConfig = z.infer<typeof configSchema>;
