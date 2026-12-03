import type { Card } from '@kanban/shared';

export const cardFields = {
  id: true,
  title: true,
  description: true,
  dueDate: true,
  labels: { select: { labelId: true } },
  assigneeId: true,
} as const;

/** Prisma gives a DATE as UTC midnight; the API speaks YYYY-MM-DD. */
export function toCard(row: {
  id: string;
  title: string;
  description: string | null;
  dueDate: Date | null;
  labels: { labelId: string }[];
  assigneeId: string | null;
}): Card {
  const { labels, ...card } = row;
  return {
    ...card,
    dueDate: card.dueDate?.toISOString().slice(0, 10) ?? null,
    labelIds: labels.map((l) => l.labelId),
  };
}
