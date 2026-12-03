import type { Card } from '@kanban/shared';

export const cardFields = {
  id: true,
  title: true,
  description: true,
  dueDate: true,
  assigneeId: true,
} as const;

/** Prisma gives a DATE as UTC midnight; the API speaks YYYY-MM-DD. */
export function toCard(row: {
  id: string;
  title: string;
  description: string | null;
  dueDate: Date | null;
  assigneeId: string | null;
}): Card {
  return { ...row, dueDate: row.dueDate?.toISOString().slice(0, 10) ?? null };
}
