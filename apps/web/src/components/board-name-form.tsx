'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { BoardInputSchema, type BoardInput } from '@kanban/shared';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError } from '@/lib/api';

/** Board name field for create and rename; API field errors land next to the field. */
export function BoardNameForm({
  defaultName = '',
  submitLabel,
  onSubmit,
}: {
  defaultName?: string;
  submitLabel: string;
  onSubmit: (input: BoardInput) => Promise<unknown>;
}) {
  const id = useId();
  const form = useForm<BoardInput>({
    resolver: zodResolver(BoardInputSchema),
    defaultValues: { name: defaultName },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (input) => {
    try {
      await onSubmit(input);
      form.reset({ name: defaultName });
    } catch (e) {
      const message =
        (e instanceof ApiError && e.fieldErrors.name) ||
        (e instanceof Error ? e.message : 'Something went wrong');
      form.setError('name', { message });
    }
  });

  return (
    <form onSubmit={submit} noValidate className="flex items-start gap-2">
      <div className="flex flex-1 flex-col gap-1">
        <Label htmlFor={id} className="sr-only">
          Board name
        </Label>
        <Input
          id={id}
          placeholder="Board name"
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? `${id}-error` : undefined}
          {...form.register('name')}
        />
        {errors.name && (
          <p id={`${id}-error`} className="text-sm text-destructive">
            {errors.name.message}
          </p>
        )}
      </div>
      <Button type="submit" disabled={isSubmitting}>
        {submitLabel}
      </Button>
    </form>
  );
}
