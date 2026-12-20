import { ApiProperty } from '@nestjs/swagger';
import { InviteResponse } from '../shared/invite.response';

export class ListInvitesResponse {
  @ApiProperty({ description: 'Whether this account can make invite links' })
  canInvite!: boolean;

  @ApiProperty({ type: [InviteResponse], description: 'Links not used yet' })
  invites!: InviteResponse[];
}
