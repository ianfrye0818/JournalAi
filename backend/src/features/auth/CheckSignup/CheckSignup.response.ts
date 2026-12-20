import { ApiProperty } from '@nestjs/swagger';
import { SIGNUP_PROBLEMS, type SignupProblem } from '../shared/signup-gate';

export class CheckSignupResponse {
  @ApiProperty({
    enum: Object.keys(SIGNUP_PROBLEMS),
    nullable: true,
    description: 'Null when signing up is allowed',
  })
  problem!: SignupProblem | null;
}
