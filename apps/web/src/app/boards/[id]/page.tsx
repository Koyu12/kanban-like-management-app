'use client';

import {
  type Board,
  BoardSchema,
  ColumnInputSchema,
  ColumnSchema,
  type ColumnInput,
} from '@kanban/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { BoardLabels, LabelChip } from '@/components/board-labels';
import { BoardMembers } from '@/components/board-members';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { NameForm } from '@/components/name-form';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { api, ApiError, useSignInOnUnauthorized } from '@/lib/api';
import { AddCardForm, CardDialog } from './cards';

export default function BoardPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  // The whole Board comes from this one read; every edit refetches it.
  const board = useQuery({
    queryKey: ['board', id],
    queryFn: () => api(`/boards/${id}`, { schema: BoardSchema }),
    retry: false,
    refetchOnWindowFocus: true,
  });
  useSignInOnUnauthorized(board.error);
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['board', id] });

  async function addColumn(input: ColumnInput) {
    await api(`/boards/${id}/columns`, { body: input, schema: ColumnSchema });
    await refresh();
  }

  return (
    <main className="flex min-h-screen flex-col p-4 sm:p-8">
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
          <div className="mt-6 flex flex-1 items-start gap-4 overflow-x-auto pb-4">
            {board.data.columns.map((column) => (
              <ColumnView
                key={column.id}
                column={column}
                labels={board.data.labels}
                onChange={refresh}
              />
            ))}
            <div className="w-72 shrink-0">
              <NameForm
                label="Column name"
                schema={ColumnInputSchema}
                submitLabel="Add Column"
                onSubmit={addColumn}
              />
            </div>
          </div>
          <BoardLabels
            boardId={id}
            labels={board.data.labels}
            onChange={refresh}
          />
          <BoardMembers boardId={id} role={board.data.role} />
          <Suspense>
            <CardDialog board={board.data} onChange={refresh} />
          </Suspense>
        </>
      )}
    </main>
  );
}

function ColumnView({
  column,
  labels,
  onChange,
}: {
  column: Board['columns'][number];
  labels: Board['labels'];
  onChange: () => Promise<unknown>;
}) {
  const [renaming, setRenaming] = useState(false);

  async function rename(input: ColumnInput) {
    await api(`/columns/${column.id}`, {
      method: 'PATCH',
      body: input,
      schema: ColumnSchema,
    });
    await onChange();
    setRenaming(false);
  }

  async function remove() {
    await api(`/columns/${column.id}`, { method: 'DELETE' });
    await onChange();
  }

  return (
    <section
      aria-label={column.name}
      data-testid="column"
      className="w-72 shrink-0 rounded-lg border bg-muted/40 p-3"
    >
      <div className="flex items-center gap-1">
        <h2 className="flex-1 truncate font-medium">{column.name}</h2>
        <Dialog open={renaming} onOpenChange={setRenaming}>
          <DialogTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Rename ${column.name}`}
              >
                <Pencil />
              </Button>
            }
          />
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Rename Column</DialogTitle>
            </DialogHeader>
            <NameForm
              defaultName={column.name}
              label="Column name"
              schema={ColumnInputSchema}
              submitLabel="Rename"
              onSubmit={rename}
            />
          </DialogContent>
        </Dialog>
        <ConfirmDialog
          trigger={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Delete ${column.name}`}
            >
              <Trash2 />
            </Button>
          }
          title={`Delete “${column.name}”?`}
          description="This deletes the Column and all its Cards. It cannot be undone."
          confirmLabel="Delete Column"
          onConfirm={remove}
        />
      </div>
      <ul className="mt-3 flex flex-col gap-2">
        {column.cards.map((card) => (
          <li key={card.id}>
            <Link
              href={{ query: { card: card.id } }}
              scroll={false}
              data-testid="card"
              className="block rounded-md border bg-background p-2 text-sm shadow-xs hover:bg-accent"
            >
              <span className="block break-words">{card.title}</span>
              {card.labelIds.length > 0 && (
                <span className="mt-1 flex flex-wrap gap-1">
                  {labels
                    .filter((l) => card.labelIds.includes(l.id))
                    .map((l) => (
                      <LabelChip key={l.id} label={l} />
                    ))}
                </span>
              )}
              {card.dueDate && (
                <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <CalendarDays className="size-3" aria-hidden />
                  <span className="sr-only">Due</span>
                  <time dateTime={card.dueDate}>
                    {formatDate(card.dueDate)}
                  </time>
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <AddCardForm columnId={column.id} onAdded={onChange} />
      </div>
    </section>
  );
}

/** A YYYY-MM-DD calendar date, shown as written: no time zone shift. */
function formatDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
