import { ApiProperty } from '@nestjs/swagger';

export class GetPushKeyResponse {
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'VAPID public key; null when push is not configured',
  })
  publicKey!: string | null;
}
