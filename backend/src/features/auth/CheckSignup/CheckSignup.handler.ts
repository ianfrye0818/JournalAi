import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { SignupGate } from '../shared/signup-gate';
import { CheckSignupQuery } from './CheckSignup.query';
import { CheckSignupResponse } from './CheckSignup.response';

@QueryHandler(CheckSignupQuery)
export class CheckSignupHandler implements IQueryHandler<
  CheckSignupQuery,
  CheckSignupResponse
> {
  constructor(private readonly gate: SignupGate) {}

  async execute({ request }: CheckSignupQuery): Promise<CheckSignupResponse> {
    return { problem: await this.gate.check(request.invite) };
  }
}
