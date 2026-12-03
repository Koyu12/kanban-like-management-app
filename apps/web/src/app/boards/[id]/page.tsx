'use client';

import { BoardSummarySchema } from '@kanban/shared';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { BoardMembers } from '@/components/board-members';
import { api, ApiError, useSignInOnUnauthorized } from '@/lib/api';

// shortcut: shows only the Board name; Columns and Cards arrive with #6/#7.
export default function BoardPage() {
  const { id } = useParams<{ id: string }>();
  const board = useQuery({
    queryKey: ['board', id],
    queryFn: () => api(`/boards/${id}`, { schema: BoardSummarySchema }),
    retry: false,
  });
  useSignInOnUnauthorized(board.error);

  return (
    <main className="p-8">
      <Link href="/" className="text-sm underline">
        All Boards
      </Link>
      {board.isPending && <p className="mt-4">Loading Board…</p>}
      {board.error instanceof ApiError && board.error.status === 404 && (
        <p className="mt-4">Board not found.</p>
      )}
      {board.isSuccess && (
        <>
          <h1 className="mt-4 text-2xl font-semibold">{board.data.name}</h1>
          <BoardMembers boardId={id} role={board.data.role} />
        </>
      )}
    </main>
  );
}
