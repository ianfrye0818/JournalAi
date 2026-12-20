import { ApiProperty } from '@nestjs/swagger';
import type { SignupInvite } from '@prisma/generated';

export class InviteResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  expiresAt!: Date;

  static from({ id, expiresAt }: SignupInvite): InviteResponse {
    return { id, expiresAt };
  }
}
