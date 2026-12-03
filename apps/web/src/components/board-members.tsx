'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  AddBoardMemberInputSchema,
  BoardMemberListSchema,
  BoardMemberSchema,
  type AddBoardMemberInput,
  type BoardRole,
} from '@kanban/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { UserMinus } from 'lucide-react';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, ApiError } from '@/lib/api';

const roleLabel: Record<BoardRole, string> = {
  OWNER: 'Owner',
  EDITOR: 'Editor',
};

/** Board Members with their roles; the Owner also adds and removes Editors. */
export function BoardMembers({
  boardId,
  role,
}: {
  boardId: string;
  role: BoardRole;
}) {
  const queryClient = useQueryClient();
  const queryKey = ['board', boardId, 'members'];
  const members = useQuery({
    queryKey,
    queryFn: () =>
      api(`/boards/${boardId}/members`, { schema: BoardMemberListSchema }),
    retry: false,
  });
  // Refresh the whole Board too: removing an Editor unassigns their Cards.
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['board', boardId] });
  const isOwner = role === 'OWNER';

  return (
    <section className="mt-8 max-w-xl">
      <h2 className="text-lg font-semibold">Board Members</h2>
      {isOwner && (
        <AddBoardMemberForm
          onSubmit={async (input) => {
            await api(`/boards/${boardId}/members`, {
              body: input,
              schema: BoardMemberSchema,
            });
            await refresh();
          }}
        />
      )}
      {members.isError && (
        <p role="alert" className="mt-4 text-destructive">
          Could not load Board Members: {members.error.message}
        </p>
      )}
      {members.isSuccess && (
        <ul
          className="mt-4 divide-y rounded-lg border"
          data-testid="board-members"
        >
          {members.data.map((member) => (
            <li
              key={member.userId}
              className="flex items-center gap-3 px-4 py-2"
            >
              <div className="flex-1">
                <p>{member.name}</p>
                <p className="text-sm text-muted-foreground">{member.email}</p>
              </div>
              <span className="text-sm">{roleLabel[member.role]}</span>
              {isOwner && member.role === 'EDITOR' && (
                <ConfirmDialog
                  trigger={
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${member.name}`}
                    >
                      <UserMinus />
                    </Button>
                  }
                  title={`Remove ${member.name}?`}
                  description="They lose access to this Board right away."
                  confirmLabel="Remove"
                  onConfirm={async () => {
                    await api(`/boards/${boardId}/members/${member.userId}`, {
                      method: 'DELETE',
                    });
                    await refresh();
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AddBoardMemberForm({
  onSubmit,
}: {
  onSubmit: (input: AddBoardMemberInput) => Promise<unknown>;
}) {
  const id = useId();
  const form = useForm<AddBoardMemberInput>({
    resolver: zodResolver(AddBoardMemberInputSchema),
    defaultValues: { email: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (input) => {
    try {
      await onSubmit(input);
      form.reset();
    } catch (e) {
      const message =
        (e instanceof ApiError && e.fieldErrors.email) ||
        (e instanceof Error ? e.message : 'Something went wrong');
      form.setError('email', { message });
    }
  });

  return (
    <form onSubmit={submit} noValidate className="mt-3 flex items-start gap-2">
      <div className="flex flex-1 flex-col gap-1">
        <Label htmlFor={id} className="sr-only">
          Email
        </Label>
        <Input
          id={id}
          type="email"
          placeholder="Email of a User"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? `${id}-error` : undefined}
          {...form.register('email')}
        />
        {errors.email && (
          <p id={`${id}-error`} className="text-sm text-destructive">
            {errors.email.message}
          </p>
        )}
      </div>
      <Button type="submit" disabled={isSubmitting}>
        Add Board Member
      </Button>
    </form>
  );
}
