import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { BoardMember } from '@kanban/shared';
import { Prisma } from '../generated/prisma/client';
import { BoardsService } from '../boards/boards.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BoardMembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly boards: BoardsService,
  ) {}

  async list(boardId: string, userId: string): Promise<BoardMember[]> {
    await this.boards.findForUser(boardId, userId);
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

  async add(
    boardId: string,
    userId: string,
    email: string,
  ): Promise<BoardMember> {
    await this.requireOwner(boardId, userId);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user)
      throw new BadRequestException(
        'No User has this email. Ask them to sign up first.',
      );
    try {
      await this.prisma.boardMember.create({
        data: { boardId, userId: user.id, role: 'EDITOR' },
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      )
        throw new ConflictException('This User is already a Board Member.');
      throw e;
    }
    return {
      userId: user.id,
      name: user.name,
      email: user.email,
      role: 'EDITOR',
    };
  }

  async remove(boardId: string, userId: string, memberId: string) {
    await this.requireOwner(boardId, userId);
    if (memberId === userId)
      throw new BadRequestException('The Owner cannot remove themselves.');
    // shortcut: Cards assigned to the removed Editor are unassigned with the Assignee ticket (#11).
    const { count } = await this.prisma.boardMember.deleteMany({
      where: { boardId, userId: memberId },
    });
    if (count === 0) throw new NotFoundException('Board Member not found');
  }

  /** 404 for non-Board-Members, 403 for Editors: only the Owner manages access. */
  private async requireOwner(boardId: string, userId: string) {
    const board = await this.boards.findForUser(boardId, userId);
    if (board.role !== 'OWNER')
      throw new ForbiddenException('Only the Owner can manage Board Members');
  }
}
