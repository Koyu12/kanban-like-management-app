import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  BoardInputSchema,
  BoardSchema,
  BoardSummarySchema,
} from '@kanban/shared';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { BoardsService } from './boards.service';

class BoardInputDto extends createZodDto(BoardInputSchema) {}
class BoardSummaryDto extends createZodDto(BoardSummarySchema) {}
class BoardDto extends createZodDto(BoardSchema) {}

@ApiTags('boards')
@ApiCookieAuth()
@Controller('boards')
export class BoardsController {
  constructor(private readonly boards: BoardsService) {}

  @Get()
  @ZodResponse({ type: [BoardSummaryDto] })
  list(@Session() session: UserSession) {
    return this.boards.listForUser(session.user.id);
  }

  @Post()
  @ZodResponse({ status: 201, type: BoardSummaryDto })
  create(@Session() session: UserSession, @Body() body: BoardInputDto) {
    return this.boards.create(session.user.id, body.name);
  }

  @Get(':id')
  @ApiNotFoundResponse({ description: 'No such Board, or not a Board Member' })
  @ZodResponse({ type: BoardDto })
  get(@Session() session: UserSession, @Param('id') id: string) {
    return this.boards.get(id, session.user.id);
  }

  @Patch(':id')
  @ApiNotFoundResponse({ description: 'No such Board, or not a Board Member' })
  @ZodResponse({ type: BoardSummaryDto })
  rename(
    @Session() session: UserSession,
    @Param('id') id: string,
    @Body() body: BoardInputDto,
  ) {
    return this.boards.rename(id, session.user.id, body.name);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse({
    description: 'Board and everything under it deleted',
  })
  @ApiForbiddenResponse({ description: 'Not the Owner' })
  @ApiNotFoundResponse({ description: 'No such Board, or not a Board Member' })
  async delete(@Session() session: UserSession, @Param('id') id: string) {
    await this.boards.delete(id, session.user.id);
  }
}
