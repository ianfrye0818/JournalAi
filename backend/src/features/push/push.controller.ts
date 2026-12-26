import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Put,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type AuthUser,
} from '@src/decorators/current-user.decorator';
import { DeletePushSubscriptionCommand } from './DeletePushSubscription/DeletePushSubscription.command';
import { DeletePushSubscriptionRequest } from './DeletePushSubscription/DeletePushSubscription.request';
import { GetPushKeyQuery } from './GetPushKey/GetPushKey.query';
import { GetPushKeyResponse } from './GetPushKey/GetPushKey.response';
import { SavePushSubscriptionCommand } from './SavePushSubscription/SavePushSubscription.command';
import { SavePushSubscriptionRequest } from './SavePushSubscription/SavePushSubscription.request';

@ApiTags('Push')
@Controller('push')
export class PushController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get('key')
  @ApiOkResponse({ type: GetPushKeyResponse })
  key(): Promise<GetPushKeyResponse> {
    return this.queryBus.execute(new GetPushKeyQuery());
  }

  @Put('subscription')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async save(
    @CurrentUser() user: AuthUser,
    @Body() body: SavePushSubscriptionRequest,
  ): Promise<void> {
    await this.commandBus.execute(
      new SavePushSubscriptionCommand(user.id, body),
    );
  }

  @Delete('subscription')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async remove(
    @CurrentUser() user: AuthUser,
    @Body() body: DeletePushSubscriptionRequest,
  ): Promise<void> {
    await this.commandBus.execute(
      new DeletePushSubscriptionCommand(user.id, body.endpoint),
    );
  }
}
