'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type Board,
  type Card,
  CardCreateSchema,
  CardSchema,
  CardUpdateSchema,
  type CardCreate,
  type CardUpdate,
} from '@kanban/shared';
import { Trash2 } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useId } from 'react';
import {
  type FieldValues,
  type Path,
  useForm,
  type UseFormReturn,
} from 'react-hook-form';
import { CardLabelsField } from '@/components/board-labels';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, ApiError } from '@/lib/api';

/** Puts API field errors next to their fields; anything else lands on `fallback`. */
function showError<T extends FieldValues>(
  form: UseFormReturn<T>,
  e: unknown,
  fallback: Path<T>,
) {
  const fields = e instanceof ApiError ? Object.entries(e.fieldErrors) : [];
  for (const [field, message] of fields)
    form.setError(field as Path<T>, { message });
  if (!fields.length)
    form.setError(fallback, {
      message: e instanceof Error ? e.message : 'Something went wrong',
    });
}

export function AddCardForm({
  columnId,
  onAdded,
}: {
  columnId: string;
  onAdded: () => Promise<unknown>;
}) {
  const id = useId();
  const form = useForm<CardCreate>({
    resolver: zodResolver(CardCreateSchema),
    defaultValues: { title: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (input) => {
    try {
      await api(`/columns/${columnId}/cards`, {
        body: input,
        schema: CardSchema,
      });
      await onAdded();
      form.reset();
    } catch (e) {
      showError(form, e, 'title');
    }
  });

  return (
    <form onSubmit={submit} noValidate className="flex items-start gap-2">
      <div className="flex flex-1 flex-col gap-1">
        <Label htmlFor={id} className="sr-only">
          Card title
        </Label>
        <Input
          id={id}
          placeholder="Card title"
          aria-invalid={!!errors.title}
          aria-describedby={errors.title ? `${id}-error` : undefined}
          {...form.register('title')}
        />
        {errors.title && (
          <p id={`${id}-error`} className="text-sm text-destructive">
            {errors.title.message}
          </p>
        )}
      </div>
      <Button type="submit" variant="secondary" disabled={isSubmitting}>
        Add Card
      </Button>
    </form>
  );
}

/** The open Card comes from `?card=<id>`, so a link to it survives reload. */
export function CardDialog({
  board,
  onChange,
}: {
  board: Board;
  onChange: () => Promise<unknown>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const cardId = useSearchParams().get('card');
  const card = board.columns
    .flatMap((c) => c.cards)
    .find((c) => c.id === cardId);
  const close = () => router.replace(pathname, { scroll: false });

  return (
    <Dialog open={!!card} onOpenChange={(open) => !open && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Card</DialogTitle>
        </DialogHeader>
        {/* Keyed so the form resets when another Card opens. */}
        {card && (
          <CardLabelsField
            card={card}
            labels={board.labels}
            onChange={onChange}
          />
        )}
        {card && (
          <CardEditForm
            key={card.id}
            card={card}
            members={board.members}
            onSaved={async () => {
              await onChange();
              close();
            }}
            onDeleted={async () => {
              close();
              await onChange();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CardEditForm({
  card,
  members,
  onSaved,
  onDeleted,
}: {
  card: Card;
  members: Board['members'];
  onSaved: () => Promise<unknown>;
  onDeleted: () => Promise<unknown>;
}) {
  const id = useId();
  const form = useForm<CardUpdate>({
    resolver: zodResolver(CardUpdateSchema),
    defaultValues: {
      title: card.title,
      description: card.description ?? '',
      dueDate: card.dueDate,
      assigneeId: card.assigneeId ?? '',
    },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (input) => {
    try {
      await api(`/cards/${card.id}`, {
        method: 'PATCH',
        body: input,
        schema: CardSchema,
      });
      await onSaved();
    } catch (e) {
      showError(form, e, 'title');
    }
  });

  async function remove() {
    await api(`/cards/${card.id}`, { method: 'DELETE' });
    await onDeleted();
  }

  const fieldError = (field: keyof CardUpdate) =>
    errors[field] && (
      <p id={`${id}-${field}-error`} className="text-sm text-destructive">
        {errors[field].message}
      </p>
    );
  const describedBy = (field: keyof CardUpdate) =>
    errors[field] ? `${id}-${field}-error` : undefined;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-title`}>Title</Label>
        <Input
          id={`${id}-title`}
          aria-invalid={!!errors.title}
          aria-describedby={describedBy('title')}
          {...form.register('title')}
        />
        {fieldError('title')}
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-description`}>Description</Label>
        <textarea
          id={`${id}-description`}
          rows={5}
          className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm dark:bg-input/30"
          aria-invalid={!!errors.description}
          aria-describedby={describedBy('description')}
          {...form.register('description')}
        />
        {fieldError('description')}
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-dueDate`}>Due date</Label>
        <div className="flex gap-2">
          <Input
            id={`${id}-dueDate`}
            type="date"
            aria-invalid={!!errors.dueDate}
            aria-describedby={describedBy('dueDate')}
            {...form.register('dueDate', {
              // An emptied date input means no due date.
              setValueAs: (v: string | null) => v || null,
            })}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              form.setValue('dueDate', null, { shouldDirty: true })
            }
          >
            Clear
          </Button>
        </div>
        {fieldError('dueDate')}
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-assigneeId`}>Assignee</Label>
        <select
          id={`${id}-assigneeId`}
          className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm dark:bg-input/30"
          aria-invalid={!!errors.assigneeId}
          aria-describedby={describedBy('assigneeId')}
          {...form.register('assigneeId', {
            // The empty option unassigns.
            setValueAs: (v: string | null) => v || null,
          })}
        >
          <option value="">Unassigned</option>
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.name}
            </option>
          ))}
        </select>
        {fieldError('assigneeId')}
      </div>
      <div className="flex items-center justify-between gap-2">
        <ConfirmDialog
          trigger={
            <Button type="button" variant="ghost">
              <Trash2 />
              Delete Card
            </Button>
          }
          title={`Delete “${card.title}”?`}
          description="This deletes the Card. It cannot be undone."
          confirmLabel="Delete Card"
          onConfirm={remove}
        />
        <Button type="submit" disabled={isSubmitting}>
          Save
        </Button>
      </div>
    </form>
  );
}
