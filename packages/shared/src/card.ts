import { z } from 'zod';

export const CardTitleSchema = z
  .string()
  .trim()
  .min(1, 'Card title is required')
  .max(200, 'Card title must be at most 200 characters');

/** Body of add. */
export const CardCreateSchema = z.object({ title: CardTitleSchema });

export type CardCreate = z.infer<typeof CardCreateSchema>;

/** Body of Edit: send only the fields that change; null clears. */
export const CardUpdateSchema = z
  .object({
    title: CardTitleSchema,
    description: z
      .string()
      .trim()
      .max(5000, 'Description must be at most 5000 characters')
      .nullable(),
    dueDate: z.iso.date('Due date must be a date (YYYY-MM-DD)').nullable(),
    /** A Board Member's userId; null unassigns. */
    assigneeId: z.string().nullable(),
  })
  .partial();

export type CardUpdate = z.infer<typeof CardUpdateSchema>;

/** `dueDate` is a calendar date, YYYY-MM-DD. Positions stay server-side (ADR 0004). */
export const CardSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  dueDate: z.string().nullable(),
  /** Ids of this Card's Labels; the Board read carries the Labels themselves. */
  labelIds: z.array(z.string()),
  /** userId of a Board Member of this Board, or null. */
  assigneeId: z.string().nullable(),
});

export type Card = z.infer<typeof CardSchema>;

/**
 * Body of Move: the target Column and the Cards that end up directly above
 * (`beforeId`) and below (`afterId`) it. The server computes the Position (ADR 0004).
 */
export const CardMoveSchema = z.object({
  columnId: z.string(),
  beforeId: z.string().nullish(),
  afterId: z.string().nullish(),
});

export type CardMove = z.infer<typeof CardMoveSchema>;
