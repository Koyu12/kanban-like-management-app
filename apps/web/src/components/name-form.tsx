'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { BoardInputSchema } from '@kanban/shared';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError } from '@/lib/api';

type NameInput = { name: string };

/**
 * One name field for create and rename of a Board or Column (pass the
 * Column schema and label); API field errors land next to the field.
 */
export function NameForm({
  defaultName = '',
  label = 'Board name',
  schema = BoardInputSchema,
  submitLabel,
  onSubmit,
}: {
  defaultName?: string;
  label?: string;
  schema?: typeof BoardInputSchema;
  submitLabel: string;
  onSubmit: (input: NameInput) => Promise<unknown>;
}) {
  const id = useId();
  const form = useForm<NameInput>({
    resolver: zodResolver(schema),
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
          {label}
        </Label>
        <Input
          id={id}
          placeholder={label}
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
