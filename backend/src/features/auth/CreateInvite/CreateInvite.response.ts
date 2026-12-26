import { ApiProperty } from '@nestjs/swagger';

export class CreateInviteResponse {
  @ApiProperty({
    description: 'Shown once; share it as /sign-up?invite=<token>',
  })
  token!: string;
}
