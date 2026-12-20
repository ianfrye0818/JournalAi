import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { PushSender } from '../push-sender';
import { GetPushKeyQuery } from './GetPushKey.query';
import { GetPushKeyResponse } from './GetPushKey.response';

@QueryHandler(GetPushKeyQuery)
export class GetPushKeyHandler implements IQueryHandler<GetPushKeyQuery> {
  constructor(private readonly sender: PushSender) {}

  execute(): Promise<GetPushKeyResponse> {
    return Promise.resolve({ publicKey: this.sender.publicKey });
  }
}
