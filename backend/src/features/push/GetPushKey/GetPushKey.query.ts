import { Query } from '@nestjs/cqrs';
import { GetPushKeyResponse } from './GetPushKey.response';

export class GetPushKeyQuery extends Query<GetPushKeyResponse> {}
