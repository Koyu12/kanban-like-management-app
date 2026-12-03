import { Injectable, NotFoundException } from '@nestjs/common';
import { type Column, generateKeyBetween } from '@kanban/shared';
import { BoardsService } from '../boards/boards.service';
import { PrismaService } from '../prisma/prisma.service';

const columnFields = { id: true, name: true } as const;

@Injectable()
export class ColumnsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly boards: BoardsService,
  ) {}

  /** Board Members only; anyone else gets 404, as does an unknown Column. */
  private async findForUser(columnId: string, userId: string) {
    const column = await this.prisma.column.findUnique({
      where: { id: columnId },
    });
    if (!column) throw new NotFoundException('Column not found');
    await this.boards.findForUser(column.boardId, userId);
    return column;
  }

  async add(boardId: string, userId: string, name: string): Promise<Column> {
    await this.boards.findForUser(boardId, userId);
    const last = await this.prisma.column.findFirst({
      where: { boardId },
      orderBy: { position: 'desc' },
    });
    // shortcut: two concurrent adds can get the same key and tie in order; add a unique index + retry if that matters.
    return this.prisma.column.create({
      data: {
        boardId,
        name,
        position: generateKeyBetween(last?.position ?? null, null),
      },
      select: columnFields,
    });
  }

  async rename(columnId: string, userId: string, name: string) {
    await this.findForUser(columnId, userId);
    return this.prisma.column.update({
      where: { id: columnId },
      data: { name },
      select: columnFields,
    });
  }

  async delete(columnId: string, userId: string) {
    await this.findForUser(columnId, userId);
    // Its Cards go with it via ON DELETE CASCADE.
    await this.prisma.column.delete({ where: { id: columnId } });
  }
}
