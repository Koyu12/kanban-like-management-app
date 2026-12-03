import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  type Card,
  type CardMove,
  type CardUpdate,
  generateKeyBetween,
} from '@kanban/shared';
import { BoardsService } from '../boards/boards.service';
import { PrismaService } from '../prisma/prisma.service';
import { cardFields, toCard } from './card-row';

@Injectable()
export class CardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly boards: BoardsService,
  ) {}

  /** Board Members only; anyone else gets 404, as does an unknown Card. */
  private async checkAccess(cardId: string, userId: string) {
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
    // shortcut: two concurrent adds can get the same key and tie in order; add a unique index + retry if that matters.
    const card = await this.prisma.card.create({
      data: {
        columnId,
        title,
        position: generateKeyBetween(last?.position ?? null, null),
      },
      select: cardFields,
    });
    return toCard(card);
  }

  async update(cardId: string, userId: string, input: CardUpdate) {
    const boardId = await this.checkAccess(cardId, userId);
    const { dueDate, description, assigneeId } = input;
    if (assigneeId) {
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

    const neighbour = async (id: string | null | undefined) => {
      if (!id) return null;
      const n = await this.prisma.card.findUnique({ where: { id } });
      if (!n || n.columnId !== input.columnId || n.id === cardId)
        throw new BadRequestException(
          'Neighbours must be Cards in the target Column',
        );
      return n.position;
    };
    const before = await neighbour(input.beforeId);
    const after = await neighbour(input.afterId);
    // fractional-indexing silently swaps out-of-order keys, so check here.
    if (before && after && before >= after)
      throw new BadRequestException('beforeId must come before afterId');
    const moved = await this.prisma.card.update({
      where: { id: cardId },
      data: {
        columnId: input.columnId,
        position: generateKeyBetween(before, after),
      },
      select: cardFields,
    });
    return toCard(moved);
  }

  async delete(cardId: string, userId: string) {
    await this.checkAccess(cardId, userId);
    await this.prisma.card.delete({ where: { id: cardId } });
  }
}
