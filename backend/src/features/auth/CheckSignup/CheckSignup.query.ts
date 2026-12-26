import { Query } from '@nestjs/cqrs';
import { CheckSignupRequest } from './CheckSignup.request';
import { CheckSignupResponse } from './CheckSignup.response';

export class CheckSignupQuery extends Query<CheckSignupResponse> {
  constructor(public readonly request: CheckSignupRequest) {
    super();
  }
}
