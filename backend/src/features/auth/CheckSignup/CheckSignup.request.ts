import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CheckSignupRequest {
  @ApiProperty({ required: false, description: 'Token from an invite link' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  invite?: string;
}
