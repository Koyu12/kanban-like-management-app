'use client';

import {
  closestCorners,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useDndContext,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  horizontalListSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  type Board,
  BoardSchema,
  CardSchema,
  ColumnInputSchema,
  ColumnSchema,
  type ColumnInput,
} from '@kanban/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  GripVertical,
  Pencil,
  Trash2,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Suspense, useId, useState } from 'react';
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
  const [moveError, setMoveError] = useState<string | null>(null);
  const dndId = useId(); // stable ids keep SSR and client markup equal
  const sensors = useSensors(
    // A short distance keeps a plain click opening the Card.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    // Space picks up and drops; Enter still opens the Card.
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] },
    }),
  );

  /** Shows `next` at once, then runs `save`; if it fails, snaps back to `prev`. */
  async function saveMove(
    prev: Board,
    next: Board,
    name: string,
    save: () => Promise<unknown>,
  ) {
    setMoveError(null);
    await queryClient.cancelQueries({ queryKey: ['board', id] });
    queryClient.setQueryData(['board', id], next);
    try {
      await save();
    } catch (e) {
      queryClient.setQueryData(['board', id], prev);
      setMoveError(
        `Could not Move “${name}”: ${e instanceof Error ? e.message : 'something went wrong'}`,
      );
    }
    await refresh();
  }

  /** Applies the Move at once, then saves it; a rejected Move snaps back. */
  async function moveCard({ active, over }: DragEndEvent) {
    const prev = board.data;
    if (!prev || !over) return;
    const cardId = String(active.id);
    const overId = String(over.id);
    const from = prev.columns.find((c) => c.cards.some((k) => k.id === cardId));
    const to =
      prev.columns.find((c) => c.id === overId) ??
      prev.columns.find((c) => c.cards.some((k) => k.id === overId));
    if (!from || !to) return;
    const card = from.cards.find((k) => k.id === cardId)!;
    let cards: Board['columns'][number]['cards'];
    if (from === to) {
      const oldIndex = to.cards.indexOf(card);
      const overIndex = to.cards.findIndex((k) => k.id === overId);
      const newIndex = overIndex < 0 ? to.cards.length - 1 : overIndex;
      if (newIndex === oldIndex) return;
      cards = arrayMove(to.cards, oldIndex, newIndex);
    } else {
      // Dropped on a Card: take its place; on the Column itself: go last.
      const at = to.cards.findIndex((k) => k.id === overId);
      cards = [...to.cards];
      cards.splice(at < 0 ? cards.length : at, 0, card);
    }
    const index = cards.indexOf(card);
    const next: Board = {
      ...prev,
      columns: prev.columns.map((c) =>
        c === to
          ? { ...c, cards }
          : c === from
            ? { ...c, cards: c.cards.filter((k) => k !== card) }
            : c,
      ),
    };
    await saveMove(prev, next, card.title, () =>
      api(`/cards/${cardId}/move`, {
        body: {
          columnId: to.id,
          beforeId: cards[index - 1]?.id ?? null,
          afterId: cards[index + 1]?.id ?? null,
        },
        schema: CardSchema,
      }),
    );
  }

  /** Same as a Card Move: apply at once, save, snap back on failure. */
  async function moveColumn({ active, over }: DragEndEvent) {
    const prev = board.data;
    if (!prev || !over) return;
    const oldIndex = prev.columns.findIndex((c) => c.id === active.id);
    // Over a Column, or over one of its Cards (pointer drags only see Columns).
    const newIndex = prev.columns.findIndex(
      (c) => c.id === over.id || c.cards.some((k) => k.id === over.id),
    );
    if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return;
    const columns = arrayMove(prev.columns, oldIndex, newIndex);
    const column = columns[newIndex]!;
    await saveMove(prev, { ...prev, columns }, column.name, () =>
      api(`/columns/${column.id}/move`, {
        body: {
          beforeId: columns[newIndex - 1]?.id ?? null,
          afterId: columns[newIndex + 1]?.id ?? null,
        },
        schema: ColumnSchema,
      }),
    );
  }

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
          {moveError && (
            <p role="alert" className="mt-4 text-destructive">
              {moveError}
            </p>
          )}
          <div className="mt-6 flex flex-1 items-start gap-4 overflow-x-auto pb-4">
            <DndContext
              id={dndId}
              sensors={sensors}
              collisionDetection={closestCorners}
              onDragEnd={(e) =>
                e.active.data.current?.type === 'column'
                  ? moveColumn(e)
                  : moveCard(e)
              }
            >
              <SortableContext
                items={board.data.columns.map((c) => c.id)}
                strategy={horizontalListSortingStrategy}
              >
                {board.data.columns.map((column) => (
                  <ColumnView
                    key={column.id}
                    column={column}
                    members={board.data.members}
                    labels={board.data.labels}
                    onChange={refresh}
                  />
                ))}
              </SortableContext>
            </DndContext>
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
          <BoardMembers
            boardId={id}
            role={board.data.role}
            members={board.data.members}
            onChange={refresh}
          />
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
  members,
  labels,
  onChange,
}: {
  column: Board['columns'][number];
  members: Board['members'];
  labels: Board['labels'];
  onChange: () => Promise<unknown>;
}) {
  const [renaming, setRenaming] = useState(false);
  // Also the drop target that lets a Card land in an empty Column, or below its last Card.
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: column.id, data: { type: 'column' } });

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
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      aria-label={column.name}
      data-testid="column"
      data-dragging={isDragging}
      className="w-72 shrink-0 rounded-lg border bg-muted/40 p-3 data-[dragging=true]:opacity-50"
    >
      <div className="flex items-center gap-1">
        {/* Drag it, or focus it and press Space, then the arrow keys, then Space. */}
        <Button
          ref={setActivatorNodeRef}
          variant="ghost"
          size="icon-sm"
          className="cursor-grab"
          {...attributes}
          {...listeners}
          aria-label={`Move ${column.name}`}
        >
          <GripVertical />
        </Button>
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
      <SortableContext
        items={column.cards.map((c) => c.id)}
        strategy={verticalListSortingStrategy}
      >
        <ul className="mt-3 flex min-h-2 flex-col gap-2">
          {column.cards.map((card) => (
            <CardView
              key={card.id}
              card={card}
              assignee={members.find((m) => m.userId === card.assigneeId)}
              labels={labels.filter((l) => card.labelIds.includes(l.id))}
            />
          ))}
        </ul>
      </SortableContext>
      <div className="mt-3">
        <AddCardForm columnId={column.id} onAdded={onChange} />
      </div>
    </section>
  );
}

/** Drag it, or focus it and press Space, then the arrow keys, then Space. */
function CardView({
  card,
  assignee,
  labels,
}: {
  card: Board['columns'][number]['cards'][number];
  assignee: Board['members'][number] | undefined;
  labels: Board['labels'];
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    // While a Column is dragged, only Columns are drop targets.
    disabled: {
      droppable: useDndContext().active?.data.current?.type === 'column',
    },
  });
  return (
    <li>
      <Link
        ref={setNodeRef}
        style={{
          transform: CSS.Translate.toString(transform),
          transition,
        }}
        {...attributes}
        {...listeners}
        // A native link drag would cancel the pointer drag.
        draggable={false}
        href={{ query: { card: card.id } }}
        scroll={false}
        data-testid="card"
        className="block rounded-md border bg-background p-2 text-sm shadow-xs hover:bg-accent data-[dragging=true]:opacity-50"
        data-dragging={isDragging}
      >
        <span className="block break-words">{card.title}</span>
        {labels.length > 0 && (
          <span className="mt-1 flex flex-wrap gap-1">
            {labels.map((l) => (
              <LabelChip key={l.id} label={l} />
            ))}
          </span>
        )}
        {card.dueDate && (
          <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <CalendarDays className="size-3" aria-hidden />
            <span className="sr-only">Due</span>
            <time dateTime={card.dueDate}>{formatDate(card.dueDate)}</time>
          </span>
        )}
        {assignee && (
          <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <UserRound className="size-3" aria-hidden />
            <span className="sr-only">Assignee</span>
            {assignee.name}
          </span>
        )}
      </Link>
    </li>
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
