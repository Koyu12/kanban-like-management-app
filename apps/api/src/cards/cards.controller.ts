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
import { CardCreateSchema, CardSchema, CardUpdateSchema } from '@kanban/shared';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { CardsService } from './cards.service';

class CardCreateDto extends createZodDto(CardCreateSchema) {}
class CardUpdateDto extends createZodDto(CardUpdateSchema) {}
class CardDto extends createZodDto(CardSchema) {}

@ApiTags('cards')
@ApiCookieAuth()
@Controller()
export class CardsController {
  constructor(private readonly cards: CardsService) {}

  @Post('columns/:columnId/cards')
  @ApiNotFoundResponse({ description: 'No such Column, or not a Board Member' })
  @ZodResponse({ status: 201, type: CardDto })
  add(
    @Session() session: UserSession,
    @Param('columnId') columnId: string,
    @Body() body: CardCreateDto,
  ) {
    return this.cards.add(columnId, session.user.id, body.title);
  }

  @Patch('cards/:id')
  @ApiNotFoundResponse({ description: 'No such Card, or not a Board Member' })
  @ZodResponse({ type: CardDto })
  update(
    @Session() session: UserSession,
    @Param('id') id: string,
    @Body() body: CardUpdateDto,
  ) {
    return this.cards.update(id, session.user.id, body);
  }

  @Delete('cards/:id')
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'Card deleted' })
  @ApiNotFoundResponse({ description: 'No such Card, or not a Board Member' })
  async delete(@Session() session: UserSession, @Param('id') id: string) {
    await this.cards.delete(id, session.user.id);
  }
}
