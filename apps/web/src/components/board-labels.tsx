'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type Card,
  CardSchema,
  type Label as BoardLabel,
  type LabelInput,
  LabelInputSchema,
  LabelSchema,
} from '@kanban/shared';
import { Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, ApiError } from '@/lib/api';

/** A Label as a colour dot plus its name, readable whatever the colour. */
export function LabelChip({ label }: { label: BoardLabel }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs">
      <span
        aria-hidden
        className="size-2 rounded-full"
        style={{ backgroundColor: label.color }}
      />
      {label.name}
    </span>
  );
}

/** The Board's Labels: any Board Member creates, renames, recolours and deletes them. */
export function BoardLabels({
  boardId,
  labels,
  onChange,
}: {
  boardId: string;
  labels: BoardLabel[];
  onChange: () => Promise<unknown>;
}) {
  return (
    <section className="mt-8 max-w-xl">
      <h2 className="text-lg font-semibold">Labels</h2>
      <LabelForm
        submitLabel="Add Label"
        onSubmit={async (input) => {
          await api(`/boards/${boardId}/labels`, {
            body: input,
            schema: LabelSchema,
          });
          await onChange();
        }}
      />
      <ul className="mt-4 flex flex-col gap-2">
        {labels.map((label) => (
          <LabelRow key={label.id} label={label} onChange={onChange} />
        ))}
      </ul>
    </section>
  );
}

function LabelRow({
  label,
  onChange,
}: {
  label: BoardLabel;
  onChange: () => Promise<unknown>;
}) {
  const [editing, setEditing] = useState(false);

  async function remove() {
    await api(`/labels/${label.id}`, { method: 'DELETE' });
    await onChange();
  }

  if (editing)
    return (
      <li>
        <LabelForm
          defaults={label}
          submitLabel="Save"
          onSubmit={async (input) => {
            await api(`/labels/${label.id}`, {
              method: 'PATCH',
              body: input,
              schema: LabelSchema,
            });
            await onChange();
            setEditing(false);
          }}
        />
      </li>
    );

  return (
    <li className="flex items-center gap-2">
      <span className="flex-1">
        <LabelChip label={label} />
      </span>
      <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
        Edit
        <span className="sr-only"> {label.name}</span>
      </Button>
      <ConfirmDialog
        trigger={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Delete ${label.name}`}
          >
            <Trash2 />
          </Button>
        }
        title={`Delete “${label.name}”?`}
        description="This removes the Label from every Card that uses it. The Cards stay."
        confirmLabel="Delete Label"
        onConfirm={remove}
      />
    </li>
  );
}

function LabelForm({
  defaults = { name: '', color: '#2563eb' },
  submitLabel,
  onSubmit,
}: {
  defaults?: LabelInput;
  submitLabel: string;
  onSubmit: (input: LabelInput) => Promise<unknown>;
}) {
  const id = useId();
  const form = useForm<LabelInput>({
    resolver: zodResolver(LabelInputSchema),
    defaultValues: { name: defaults.name, color: defaults.color },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (input) => {
    try {
      await onSubmit(input);
      form.reset();
    } catch (e) {
      const fields = e instanceof ApiError ? Object.entries(e.fieldErrors) : [];
      for (const [field, message] of fields)
        form.setError(field as keyof LabelInput, { message });
      if (!fields.length)
        form.setError('name', {
          message: e instanceof Error ? e.message : 'Something went wrong',
        });
    }
  });

  const error = errors.name?.message ?? errors.color?.message;

  return (
    <form onSubmit={submit} noValidate className="mt-2 flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <Label htmlFor={`${id}-name`} className="sr-only">
          Label name
        </Label>
        <Input
          id={`${id}-name`}
          placeholder="Label name"
          aria-invalid={!!errors.name}
          aria-describedby={error ? `${id}-error` : undefined}
          {...form.register('name')}
        />
        <Label htmlFor={`${id}-color`} className="sr-only">
          Colour
        </Label>
        <input
          id={`${id}-color`}
          type="color"
          className="h-8 w-10 shrink-0 cursor-pointer rounded border bg-transparent"
          aria-invalid={!!errors.color}
          {...form.register('color')}
        />
        <Button type="submit" disabled={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

/** Attach or detach the Board's own Labels on a Card; each toggle saves at once. */
export function CardLabelsField({
  card,
  labels,
  onChange,
}: {
  card: Card;
  labels: BoardLabel[];
  onChange: () => Promise<unknown>;
}) {
  const [error, setError] = useState<string>();

  async function toggle(labelId: string, on: boolean) {
    const labelIds = on
      ? [...card.labelIds, labelId]
      : card.labelIds.filter((l) => l !== labelId);
    try {
      setError(undefined);
      await api(`/cards/${card.id}/labels`, {
        method: 'PUT',
        body: { labelIds },
        schema: CardSchema,
      });
      await onChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    }
  }

  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="text-sm font-medium">Labels</legend>
      {labels.length === 0 && (
        <p className="text-sm text-muted-foreground">
          This Board has no Labels yet.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {labels.map((label) => (
          <label key={label.id} className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={card.labelIds.includes(label.id)}
              onChange={(e) => toggle(label.id, e.target.checked)}
            />
            <LabelChip label={label} />
          </label>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
