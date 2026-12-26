import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth.controller';
import { CheckSignupHandler } from './CheckSignup/CheckSignup.handler';
import { CreateInviteHandler } from './CreateInvite/CreateInvite.handler';
import { GetMeHandler } from './GetMe/GetMe.handler';
import { ListInvitesHandler } from './ListInvites/ListInvites.handler';
import { LoginHandler } from './Login/Login.handler';
import { LogoutHandler } from './Logout/Logout.handler';
import { RegisterHandler } from './Register/Register.handler';
import { RevokeInviteHandler } from './RevokeInvite/RevokeInvite.handler';
import { SignupGate } from './shared/signup-gate';
import { SignupController } from './signup.controller';
import { UpdateMeHandler } from './UpdateMe/UpdateMe.handler';
import { DeleteAccountHandler } from './DeleteAccount/DeleteAccount.handler';
import { RequestPasswordResetHandler } from './RequestPasswordReset/RequestPasswordReset.handler';
import { ResetPasswordHandler } from './ResetPassword/ResetPassword.handler';

@Module({
  // Limits are set per route with @Throttle; ThrottlerGuard is only applied
  // to the credential endpoints, not globally.
  imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }])],
  controllers: [AuthController, SignupController],
  providers: [
    SignupGate,
    CheckSignupHandler,
    ListInvitesHandler,
    CreateInviteHandler,
    RevokeInviteHandler,
    RegisterHandler,
    LoginHandler,
    LogoutHandler,
    GetMeHandler,
    UpdateMeHandler,
    DeleteAccountHandler,
    RequestPasswordResetHandler,
    ResetPasswordHandler,
  ],
})
export class AuthModule {}
