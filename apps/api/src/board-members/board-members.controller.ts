import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AddBoardMemberInputSchema, BoardMemberSchema } from '@kanban/shared';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { BoardMembersService } from './board-members.service';

class AddBoardMemberInputDto extends createZodDto(AddBoardMemberInputSchema) {}
class BoardMemberDto extends createZodDto(BoardMemberSchema) {}

@ApiTags('board members')
@ApiCookieAuth()
@ApiNotFoundResponse({ description: 'No such Board, or not a Board Member' })
@Controller('boards/:boardId/members')
export class BoardMembersController {
  constructor(private readonly members: BoardMembersService) {}

  @Get()
  @ZodResponse({ type: [BoardMemberDto] })
  list(@Session() session: UserSession, @Param('boardId') boardId: string) {
    return this.members.list(boardId, session.user.id);
  }

  @Post()
  @ApiBadRequestResponse({ description: 'No User has this email' })
  @ApiForbiddenResponse({ description: 'Not the Owner' })
  @ApiConflictResponse({ description: 'Already a Board Member' })
  @ZodResponse({ status: 201, type: BoardMemberDto })
  add(
    @Session() session: UserSession,
    @Param('boardId') boardId: string,
    @Body() body: AddBoardMemberInputDto,
  ) {
    return this.members.add(boardId, session.user.id, body.email);
  }

  @Delete(':userId')
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'Editor removed from the Board' })
  @ApiBadRequestResponse({ description: 'The Owner cannot remove themselves' })
  @ApiForbiddenResponse({ description: 'Not the Owner' })
  async remove(
    @Session() session: UserSession,
    @Param('boardId') boardId: string,
    @Param('userId') userId: string,
  ) {
    await this.members.remove(boardId, session.user.id, userId);
  }
}
