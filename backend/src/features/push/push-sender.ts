import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@src/services/configService/config.service';
import { sendNotification, WebPushError } from 'web-push';

export type PushTarget = { endpoint: string; p256dh: string; auth: string };
export type PushMessage = {
  title: string;
  body: string;
  url: string;
  tag?: string;
};

/** `gone` means the browser dropped the subscription and it should be forgotten. */
export type PushResult = 'sent' | 'gone' | 'failed';

/** How long a push service holds a reminder for an offline device. Later than this it's stale. */
const TTL_SECONDS = 2 * 60 * 60;
const TIMEOUT_MS = 10_000;

/** Sends Web Push messages signed with the VAPID key pair. Without the keys, push is off. */
@Injectable()
export class PushSender {
  private readonly logger = new Logger(PushSender.name);
  private readonly vapid: {
    subject: string;
    publicKey: string;
    privateKey: string;
  } | null;

  constructor(config: ConfigService) {
    const env = config.getAll();
    // Push services want an https or mailto address for whoever runs the server.
    const subject = [env.FRONTEND_URL, env.API_URL].find((url) =>
      url?.startsWith('https://'),
    );
    this.vapid =
      env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY
        ? {
            subject: subject ?? 'mailto:journalai@example.com',
            publicKey: env.VAPID_PUBLIC_KEY,
            privateKey: env.VAPID_PRIVATE_KEY,
          }
        : null;
  }

  get publicKey(): string | null {
    return this.vapid?.publicKey ?? null;
  }

  async send(
    target: PushTarget,
    message: PushMessage,
    ttlSeconds = TTL_SECONDS,
  ): Promise<PushResult> {
    if (!this.vapid) return 'failed';
    try {
      await sendNotification(
        {
          endpoint: target.endpoint,
          keys: { p256dh: target.p256dh, auth: target.auth },
        },
        JSON.stringify(message),
        {
          vapidDetails: this.vapid,
          TTL: ttlSeconds,
          timeout: TIMEOUT_MS,
          urgency: 'high',
        },
      );
      return 'sent';
    } catch (err) {
      const status = err instanceof WebPushError ? err.statusCode : null;
      if (status === 404 || status === 410) return 'gone';
      // The endpoint is a secret address for someone's device, so only its host is logged.
      this.logger.warn(
        `Push to ${new URL(target.endpoint).host} failed: ${status ?? String(err)}`,
      );
      return 'failed';
    }
  }
}
