import { IsString, MaxLength } from 'class-validator';

export class DeletePushSubscriptionRequest {
  @IsString()
  @MaxLength(2000)
  endpoint!: string;
}
