import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ColumnInputSchema, ColumnSchema } from '@kanban/shared';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { ColumnsService } from './columns.service';

class ColumnInputDto extends createZodDto(ColumnInputSchema) {}
class ColumnDto extends createZodDto(ColumnSchema) {}

@ApiTags('columns')
@ApiCookieAuth()
@Controller()
export class ColumnsController {
  constructor(private readonly columns: ColumnsService) {}

  @Post('boards/:boardId/columns')
  @ApiNotFoundResponse({ description: 'No such Board, or not a Board Member' })
  @ZodResponse({ status: 201, type: ColumnDto })
  add(
    @Session() session: UserSession,
    @Param('boardId') boardId: string,
    @Body() body: ColumnInputDto,
  ) {
    return this.columns.add(boardId, session.user.id, body.name);
  }

  @Patch('columns/:id')
  @ApiNotFoundResponse({ description: 'No such Column, or not a Board Member' })
  @ZodResponse({ type: ColumnDto })
  rename(
    @Session() session: UserSession,
    @Param('id') id: string,
    @Body() body: ColumnInputDto,
  ) {
    return this.columns.rename(id, session.user.id, body.name);
  }

  @Delete('columns/:id')
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'Column and its Cards deleted' })
  @ApiNotFoundResponse({ description: 'No such Column, or not a Board Member' })
  async delete(@Session() session: UserSession, @Param('id') id: string) {
    await this.columns.delete(id, session.user.id);
  }
}
