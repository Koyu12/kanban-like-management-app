import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  CardLabelsSchema,
  CardSchema,
  LabelInputSchema,
  LabelSchema,
  LabelUpdateSchema,
} from '@kanban/shared';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { LabelsService } from './labels.service';

class LabelInputDto extends createZodDto(LabelInputSchema) {}
class LabelUpdateDto extends createZodDto(LabelUpdateSchema) {}
class LabelDto extends createZodDto(LabelSchema) {}
class CardLabelsDto extends createZodDto(CardLabelsSchema) {}
class CardDto extends createZodDto(CardSchema) {}

@ApiTags('labels')
@ApiCookieAuth()
@Controller()
export class LabelsController {
  constructor(private readonly labels: LabelsService) {}

  @Post('boards/:boardId/labels')
  @ApiNotFoundResponse({ description: 'No such Board, or not a Board Member' })
  @ZodResponse({ status: 201, type: LabelDto })
  add(
    @Session() session: UserSession,
    @Param('boardId') boardId: string,
    @Body() body: LabelInputDto,
  ) {
    return this.labels.add(boardId, session.user.id, body);
  }

  @Patch('labels/:id')
  @ApiNotFoundResponse({ description: 'No such Label, or not a Board Member' })
  @ZodResponse({ type: LabelDto })
  update(
    @Session() session: UserSession,
    @Param('id') id: string,
    @Body() body: LabelUpdateDto,
  ) {
    return this.labels.update(id, session.user.id, body);
  }

  @Delete('labels/:id')
  @HttpCode(204)
  @ApiNoContentResponse({
    description: 'Label deleted and detached from its Cards',
  })
  @ApiNotFoundResponse({ description: 'No such Label, or not a Board Member' })
  async delete(@Session() session: UserSession, @Param('id') id: string) {
    await this.labels.delete(id, session.user.id);
  }

  @Put('cards/:cardId/labels')
  @ApiBadRequestResponse({ description: "A Label is not on the Card's Board" })
  @ApiNotFoundResponse({ description: 'No such Card, or not a Board Member' })
  @ZodResponse({ type: CardDto })
  setForCard(
    @Session() session: UserSession,
    @Param('cardId') cardId: string,
    @Body() body: CardLabelsDto,
  ) {
    return this.labels.setForCard(cardId, session.user.id, body.labelIds);
  }
}
