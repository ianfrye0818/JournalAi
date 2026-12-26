import { Type } from 'class-transformer';
import {
  IsDefined,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

/**
 * The server POSTs to this address, so only the browsers' own push services are accepted;
 * otherwise it could be pointed at something on the private network.
 */
export const PUSH_ENDPOINT =
  /^https:\/\/(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)\//;

class PushKeys {
  @IsString()
  @MaxLength(200)
  p256dh!: string;

  @IsString()
  @MaxLength(100)
  auth!: string;
}

export class SavePushSubscriptionRequest {
  @IsString()
  @MaxLength(2000)
  @Matches(PUSH_ENDPOINT, { message: 'Unknown push service' })
  endpoint!: string;

  @IsDefined()
  @ValidateNested()
  @Type(() => PushKeys)
  keys!: PushKeys;
}
