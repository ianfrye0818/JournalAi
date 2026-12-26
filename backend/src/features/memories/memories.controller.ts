import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  type AuthUser,
} from '@src/decorators/current-user.decorator';
import { ClearMemoriesCommand } from './ClearMemories/ClearMemories.command';
import { DeleteMemoryCommand } from './DeleteMemory/DeleteMemory.command';
import { ListMemoriesQuery } from './ListMemories/ListMemories.query';
import { ListMemoriesResponse } from './ListMemories/ListMemories.response';
import { UpdateMemoryCommand } from './UpdateMemory/UpdateMemory.command';
import { UpdateMemoryRequest } from './UpdateMemory/UpdateMemory.request';
import { UpdateMemoryResponse } from './UpdateMemory/UpdateMemory.response';

@ApiTags('Memories')
@Controller('memories')
export class MemoriesController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get()
  @ApiOkResponse({ type: ListMemoriesResponse })
  list(@CurrentUser() user: AuthUser): Promise<ListMemoriesResponse> {
    return this.queryBus.execute(new ListMemoriesQuery(user.id));
  }

  @Patch(':id')
  @ApiOkResponse({ type: UpdateMemoryResponse })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateMemoryRequest,
  ): Promise<UpdateMemoryResponse> {
    return this.commandBus.execute(new UpdateMemoryCommand(user.id, id, body));
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async clear(@CurrentUser() user: AuthUser): Promise<void> {
    await this.commandBus.execute(new ClearMemoriesCommand(user));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.commandBus.execute(new DeleteMemoryCommand(user.id, id));
  }
}
