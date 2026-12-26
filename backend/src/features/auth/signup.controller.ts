import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import {
  CurrentUser,
  type AuthUser,
} from '@src/decorators/current-user.decorator';
import { Public } from '@src/decorators/public.decorator';
import { CheckSignupQuery } from './CheckSignup/CheckSignup.query';
import { CheckSignupRequest } from './CheckSignup/CheckSignup.request';
import { CheckSignupResponse } from './CheckSignup/CheckSignup.response';
import { CreateInviteCommand } from './CreateInvite/CreateInvite.command';
import { CreateInviteResponse } from './CreateInvite/CreateInvite.response';
import { ListInvitesQuery } from './ListInvites/ListInvites.query';
import { ListInvitesResponse } from './ListInvites/ListInvites.response';
import { RevokeInviteCommand } from './RevokeInvite/RevokeInvite.command';

@ApiTags('Signup')
@Controller('signup')
export class SignupController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  /** Lets the sign-up page say an invite is needed before the form is filled in. */
  @Post('check')
  @Public()
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @ApiOkResponse({ type: CheckSignupResponse })
  check(@Body() body: CheckSignupRequest): Promise<CheckSignupResponse> {
    return this.queryBus.execute(new CheckSignupQuery(body));
  }

  @Get('invites')
  @ApiOkResponse({ type: ListInvitesResponse })
  list(@CurrentUser() user: AuthUser): Promise<ListInvitesResponse> {
    return this.queryBus.execute(new ListInvitesQuery(user.id));
  }

  @Post('invites')
  @ApiCreatedResponse({ type: CreateInviteResponse })
  create(@CurrentUser() user: AuthUser): Promise<CreateInviteResponse> {
    return this.commandBus.execute(new CreateInviteCommand(user.id));
  }

  @Delete('invites/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  revoke(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.commandBus.execute(new RevokeInviteCommand(user.id, id));
  }
}
