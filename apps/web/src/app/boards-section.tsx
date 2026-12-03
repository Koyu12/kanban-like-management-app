'use client';

import {
  BoardListSchema,
  BoardSummarySchema,
  type BoardInput,
  type BoardSummary,
} from '@kanban/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { BoardNameForm } from '@/components/board-name-form';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { api, useSignInOnUnauthorized } from '@/lib/api';

export function BoardsSection() {
  const queryClient = useQueryClient();
  const boards = useQuery({
    queryKey: ['boards'],
    queryFn: () => api('/boards', { schema: BoardListSchema }),
    retry: false,
  });
  useSignInOnUnauthorized(boards.error);

  const create = useMutation({
    mutationFn: (input: BoardInput) =>
      api('/boards', { body: input, schema: BoardSummarySchema }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['boards'] }),
  });

  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">Your Boards</h2>
      <div className="mt-3">
        <BoardNameForm
          submitLabel="Create Board"
          onSubmit={create.mutateAsync}
        />
      </div>
      {boards.isPending && <p className="mt-4">Loading Boards…</p>}
      {boards.isError && !boards.isPending && (
        <p role="alert" className="mt-4 text-destructive">
          Could not load Boards: {boards.error.message}
        </p>
      )}
      {boards.isSuccess && boards.data.length === 0 && (
        <p className="mt-4 text-muted-foreground" data-testid="boards-empty">
          You have no Boards yet. Create your first Board above.
        </p>
      )}
      {boards.isSuccess && boards.data.length > 0 && (
        <ul className="mt-4 divide-y rounded-lg border">
          {boards.data.map((board) => (
            <BoardRow key={board.id} board={board} />
          ))}
        </ul>
      )}
    </section>
  );
}

function BoardRow({ board }: { board: BoardSummary }) {
  const queryClient = useQueryClient();
  const [renaming, setRenaming] = useState(false);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['boards'] });

  async function rename(input: BoardInput) {
    await api(`/boards/${board.id}`, {
      method: 'PATCH',
      body: input,
      schema: BoardSummarySchema,
    });
    await refresh();
    setRenaming(false);
  }

  async function remove() {
    await api(`/boards/${board.id}`, { method: 'DELETE' });
    await refresh();
  }

  return (
    <li className="flex items-center gap-2 px-3 py-2">
      <Link
        href={`/boards/${board.id}`}
        className="flex-1 truncate font-medium hover:underline"
      >
        {board.name}
      </Link>
      <span className="text-xs text-muted-foreground">
        {board.role === 'OWNER' ? 'Owner' : 'Editor'}
      </span>
      <Dialog open={renaming} onOpenChange={setRenaming}>
        <DialogTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Rename ${board.name}`}
            >
              <Pencil />
            </Button>
          }
        />
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename Board</DialogTitle>
          </DialogHeader>
          <BoardNameForm
            defaultName={board.name}
            submitLabel="Rename"
            onSubmit={rename}
          />
        </DialogContent>
      </Dialog>
      {board.role === 'OWNER' && (
        <ConfirmDialog
          trigger={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Delete ${board.name}`}
            >
              <Trash2 />
            </Button>
          }
          title={`Delete “${board.name}”?`}
          description="This deletes the Board with all its Columns, Cards, Labels and Board Members. It cannot be undone."
          confirmLabel="Delete Board"
          onConfirm={remove}
        />
      )}
    </li>
  );
}
