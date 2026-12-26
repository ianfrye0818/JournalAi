import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { formatError } from '@src/lib/utils';
import { AwsClient } from 'aws4fetch';
import { ConfigService } from './configService/config.service';

const TIMEOUT_MS = 30_000;
const REQUIRED = [
  'R2_ACCOUNT_ID',
  'R2_BUCKET',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
] as const;

/**
 * Photo files in a private Cloudflare R2 bucket, over its S3 API. Optional: without its settings
 * the app runs as usual, `enabled` is false and devices hold on to their photos.
 */
@Injectable()
export class PhotoStorage {
  private readonly logger = new Logger(PhotoStorage.name);
  private readonly bucket: { client: AwsClient; url: string } | null;

  constructor(config: ConfigService) {
    const env = config.getAll();
    const missing = REQUIRED.filter((key) => !env[key]?.trim());
    if (missing.length > 0) {
      this.bucket = null;
      const message = `Photo storage is off; not set: ${missing.join(', ')}`;
      // Some but not all set is a mistake rather than a choice.
      if (missing.length < REQUIRED.length) this.logger.warn(message);
      else this.logger.log(message);
      return;
    }
    const [account, bucket, accessKeyId, secretAccessKey] = REQUIRED.map(
      (key) => env[key]!.trim(),
    );
    const endpoint =
      env.R2_ENDPOINT?.trim().replace(/\/+$/, '') ||
      `https://${account}.r2.cloudflarestorage.com`;
    this.bucket = {
      client: new AwsClient({
        accessKeyId,
        secretAccessKey,
        service: 's3',
        region: 'auto',
        // Devices retry on their own.
        retries: 0,
      }),
      url: `${endpoint}/${encodeURIComponent(bucket)}`,
    };
    this.logger.log('Photo storage is on');
  }

  get enabled(): boolean {
    return this.bucket !== null;
  }

  async put(key: string, file: Buffer): Promise<void> {
    await this.request('PUT', key, {
      body: new Uint8Array(file),
      headers: { 'Content-Type': 'image/jpeg' },
    });
  }

  /** Null when there is no such file. */
  async get(key: string): Promise<Buffer | null> {
    const response = await this.request('GET', key);
    if (response.status === 404) return null;
    try {
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      throw this.failed('GET', formatError(error));
    }
  }

  /** Fine if the file is already gone. */
  async delete(key: string): Promise<void> {
    await this.request('DELETE', key);
  }

  private async request(
    method: 'GET' | 'PUT' | 'DELETE',
    key: string,
    init: { body?: Uint8Array<ArrayBuffer>; headers?: HeadersInit } = {},
  ): Promise<Response> {
    if (!this.bucket) {
      throw new ServiceUnavailableException('Photo storage isn’t set up yet');
    }
    const { client, url } = this.bucket;
    let response: Response;
    try {
      response = await client.fetch(`${url}/${key}`, {
        method,
        ...init,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      throw this.failed(method, formatError(error));
    }
    if (response.ok) return response;
    const detail = await response.text().catch(() => '');
    const code = /<Code>(\w+)<\/Code>/.exec(detail)?.[1];
    // A missing bucket is also a 404, and must not pass for a missing file.
    if (
      response.status === 404 &&
      method !== 'PUT' &&
      code !== 'NoSuchBucket'
    ) {
      return response;
    }
    throw this.failed(method, `HTTP ${response.status} ${code ?? ''}`.trim());
  }

  private failed(method: string, reason: string): BadGatewayException {
    this.logger.error(`R2 ${method} failed: ${reason}`);
    return new BadGatewayException('Photo storage didn’t respond as expected');
  }
}
