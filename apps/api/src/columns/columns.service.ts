import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  type Column,
  type ColumnMove,
  generateKeyBetween,
} from '@kanban/shared';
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

  /** Writes only the moved Column's row: a key between its new neighbours. */
  async move(
    columnId: string,
    userId: string,
    input: ColumnMove,
  ): Promise<Column> {
    const column = await this.findForUser(columnId, userId);
    const neighbour = async (id: string | null | undefined) => {
      if (!id) return null;
      const n = await this.prisma.column.findUnique({ where: { id } });
      if (!n || n.boardId !== column.boardId || n.id === columnId)
        throw new BadRequestException(
          'Neighbours must be Columns on this Board',
        );
      return n.position;
    };
    const before = await neighbour(input.beforeId);
    const after = await neighbour(input.afterId);
    // fractional-indexing silently swaps out-of-order keys, so check here.
    if (before && after && before >= after)
      throw new BadRequestException('beforeId must come before afterId');
    return this.prisma.column.update({
      where: { id: columnId },
      data: { position: generateKeyBetween(before, after) },
      select: columnFields,
    });
  }

  async delete(columnId: string, userId: string) {
    await this.findForUser(columnId, userId);
    // Its Cards go with it via ON DELETE CASCADE.
    await this.prisma.column.delete({ where: { id: columnId } });
  }
}
