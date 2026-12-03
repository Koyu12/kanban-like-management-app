import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Board, BoardMember, BoardSummary } from '@kanban/shared';
import { cardFields, toCard } from '../cards/card-row';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BoardsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Loads a Board as seen by `userId`, or throws 404 when it does not exist
   * or the User is not one of its Board Members (never 403: spec #1).
   * Every Board-scoped endpoint starts here.
   */
  async findForUser(boardId: string, userId: string): Promise<BoardSummary> {
    const membership = await this.prisma.boardMember.findUnique({
      where: { boardId_userId: { boardId, userId } },
      include: { board: true },
    });
    if (!membership) throw new NotFoundException('Board not found');
    const { board, role } = membership;
    return { id: board.id, name: board.name, role };
  }

  /** The whole Board in one read, Columns and their Cards sorted by Position. */
  async get(boardId: string, userId: string): Promise<Board> {
    const board = await this.findForUser(boardId, userId);
    const columns = await this.prisma.column.findMany({
      where: { boardId },
      orderBy: { position: 'asc' },
      select: {
        id: true,
        name: true,
        cards: { orderBy: { position: 'asc' }, select: cardFields },
      },
    });
    const labels = await this.prisma.label.findMany({
      where: { boardId },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, color: true },
    });
    return {
      ...board,
      members: await this.members(boardId),
      columns: columns.map((c) => ({ ...c, cards: c.cards.map(toCard) })),
      labels,
    };
  }

  /** The Board's Board Members, oldest first, so the Owner leads. No access check. */
  async members(boardId: string): Promise<BoardMember[]> {
    const members = await this.prisma.boardMember.findMany({
      where: { boardId },
      include: { user: true },
      orderBy: { createdAt: 'asc' },
    });
    return members.map(({ user, role }) => ({
      userId: user.id,
      name: user.name,
      email: user.email,
      role,
    }));
  }

  async listForUser(userId: string): Promise<BoardSummary[]> {
    const memberships = await this.prisma.boardMember.findMany({
      where: { userId },
      include: { board: true },
      orderBy: { board: { createdAt: 'asc' } },
    });
    return memberships.map(({ board, role }) => ({
      id: board.id,
      name: board.name,
      role,
    }));
  }

  async create(userId: string, name: string): Promise<BoardSummary> {
    // The nested write runs in one transaction: no Board exists without its Owner.
    const board = await this.prisma.board.create({
      data: { name, members: { create: { userId, role: 'OWNER' } } },
    });
    return { id: board.id, name: board.name, role: 'OWNER' };
  }

  async rename(
    boardId: string,
    userId: string,
    name: string,
  ): Promise<BoardSummary> {
    const board = await this.findForUser(boardId, userId);
    await this.prisma.board.update({ where: { id: boardId }, data: { name } });
    return { ...board, name };
  }

  async delete(boardId: string, userId: string) {
    const board = await this.findForUser(boardId, userId);
    if (board.role !== 'OWNER')
      throw new ForbiddenException('Only the Owner can delete a Board');
    // Everything under the Board goes with it via ON DELETE CASCADE.
    await this.prisma.board.delete({ where: { id: boardId } });
  }
}
