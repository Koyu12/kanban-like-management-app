import { z } from 'zod';
import { BoardMemberSchema, BoardRoleSchema } from './board-member';
import { CardSchema } from './card';
import { ColumnSchema } from './column';
import { LabelSchema } from './label';

export const BoardNameSchema = z
  .string()
  .trim()
  .min(1, 'Board name is required')
  .max(100, 'Board name must be at most 100 characters');

/** Body of create and rename. */
export const BoardInputSchema = z.object({ name: BoardNameSchema });

export type BoardInput = z.infer<typeof BoardInputSchema>;

/** A Board as seen by one Board Member: `role` is that User's role. */
export const BoardSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  role: BoardRoleSchema,
});

export type BoardSummary = z.infer<typeof BoardSummarySchema>;

export const BoardListSchema = z.array(BoardSummarySchema);

/** The whole Board in one read, Columns and their Cards sorted by Position, Labels by name, plus its Board Members: the Board page renders from this alone. */
export const BoardSchema = BoardSummarySchema.extend({
  members: z.array(BoardMemberSchema),
  columns: z.array(ColumnSchema.extend({ cards: z.array(CardSchema) })),
  labels: z.array(LabelSchema),
});

export type Board = z.infer<typeof BoardSchema>;
