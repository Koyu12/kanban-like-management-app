import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Card, Label, LabelInput, LabelUpdate } from '@kanban/shared';
import { BoardsService } from '../boards/boards.service';
import { cardFields, toCard } from '../cards/card-row';
import { PrismaService } from '../prisma/prisma.service';

const labelFields = { id: true, name: true, color: true } as const;

@Injectable()
export class LabelsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly boards: BoardsService,
  ) {}

  /** Board Members only; anyone else gets 404, as does an unknown Label. */
  private async checkAccess(labelId: string, userId: string) {
    const label = await this.prisma.label.findUnique({
      where: { id: labelId },
      select: { boardId: true },
    });
    if (!label) throw new NotFoundException('Label not found');
    await this.boards.findForUser(label.boardId, userId);
  }

  async add(
    boardId: string,
    userId: string,
    input: LabelInput,
  ): Promise<Label> {
    await this.boards.findForUser(boardId, userId);
    return this.prisma.label.create({
      data: { boardId, ...input },
      select: labelFields,
    });
  }

  async update(
    labelId: string,
    userId: string,
    input: LabelUpdate,
  ): Promise<Label> {
    await this.checkAccess(labelId, userId);
    return this.prisma.label.update({
      where: { id: labelId },
      data: input,
      select: labelFields,
    });
  }

  /** Cards using the Label lose it via ON DELETE CASCADE on CardLabel; the Cards stay. */
  async delete(labelId: string, userId: string) {
    await this.checkAccess(labelId, userId);
    await this.prisma.label.delete({ where: { id: labelId } });
  }

  /** Replaces a Card's Labels with `labelIds`; each must be a Label of the Card's Board, else 400. */
  async setForCard(
    cardId: string,
    userId: string,
    labelIds: string[],
  ): Promise<Card> {
    const card = await this.prisma.card.findUnique({
      where: { id: cardId },
      select: { column: { select: { boardId: true } } },
    });
    if (!card) throw new NotFoundException('Card not found');
    const { boardId } = card.column;
    await this.boards.findForUser(boardId, userId);
    const ids = [...new Set(labelIds)];
    const found = await this.prisma.label.count({
      where: { id: { in: ids }, boardId },
    });
    if (found !== ids.length)
      throw new BadRequestException("Labels must belong to the Card's Board");
    const [, , updated] = await this.prisma.$transaction([
      this.prisma.cardLabel.deleteMany({ where: { cardId } }),
      this.prisma.cardLabel.createMany({
        data: ids.map((labelId) => ({ cardId, labelId })),
      }),
      this.prisma.card.findUniqueOrThrow({
        where: { id: cardId },
        select: cardFields,
      }),
    ]);
    return toCard(updated);
  }
}
