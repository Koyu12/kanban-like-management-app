import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Card, CardEdit, CardMove } from '@kanban/shared';
import { BoardsService } from '../boards/boards.service';
import { positionAtEnd, positionBetween } from '../positions';
import { PrismaService } from '../prisma/prisma.service';
import { cardFields, toCard } from './card-row';

@Injectable()
export class CardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly boards: BoardsService,
  ) {}

  /** Board Members only; anyone else gets 404, as does an unknown Card. Returns the Card's boardId. */
  async checkAccess(cardId: string, userId: string) {
    const card = await this.prisma.card.findUnique({
      where: { id: cardId },
      select: { column: { select: { boardId: true } } },
    });
    if (!card) throw new NotFoundException('Card not found');
    await this.boards.findForUser(card.column.boardId, userId);
    return card.column.boardId;
  }

  async add(columnId: string, userId: string, title: string): Promise<Card> {
    const column = await this.prisma.column.findUnique({
      where: { id: columnId },
    });
    if (!column) throw new NotFoundException('Column not found');
    await this.boards.findForUser(column.boardId, userId);
    const last = await this.prisma.card.findFirst({
      where: { columnId },
      orderBy: { position: 'desc' },
    });
    const card = await this.prisma.card.create({
      data: { columnId, title, position: positionAtEnd(last) },
      select: cardFields,
    });
    return toCard(card);
  }

  async edit(cardId: string, userId: string, input: CardEdit) {
    const boardId = await this.checkAccess(cardId, userId);
    const { dueDate, description, assigneeId } = input;
    if (assigneeId != null) {
      const member = await this.prisma.boardMember.findUnique({
        where: { boardId_userId: { boardId, userId: assigneeId } },
      });
      if (!member)
        throw new BadRequestException('The Assignee must be a Board Member.');
    }
    const card = await this.prisma.card.update({
      where: { id: cardId },
      data: {
        title: input.title,
        // An empty description is no description.
        description:
          description === undefined ? undefined : description || null,
        dueDate:
          dueDate === undefined ? undefined : dueDate && new Date(dueDate),
        assigneeId,
      },
      select: cardFields,
    });
    return toCard(card);
  }

  /** Writes only the moved Card's row: its Column and a key between its new neighbours. */
  async move(cardId: string, userId: string, input: CardMove): Promise<Card> {
    const boardId = await this.checkAccess(cardId, userId);
    const column = await this.prisma.column.findUnique({
      where: { id: input.columnId },
    });
    // A Column on another Board is as unknown as a missing one.
    if (column?.boardId !== boardId)
      throw new NotFoundException('Column not found');

    const position = await positionBetween(
      (id) =>
        this.prisma.card.findFirst({
          where: { id, columnId: input.columnId, NOT: { id: cardId } },
        }),
      input,
      'Neighbours must be Cards in the target Column',
    );
    const moved = await this.prisma.card.update({
      where: { id: cardId },
      data: { columnId: input.columnId, position },
      select: cardFields,
    });
    return toCard(moved);
  }

  async delete(cardId: string, userId: string) {
    await this.checkAccess(cardId, userId);
    await this.prisma.card.delete({ where: { id: cardId } });
  }
}
