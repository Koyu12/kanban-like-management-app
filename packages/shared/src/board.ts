import { z } from 'zod';

export const BoardRoleSchema = z.enum(['OWNER', 'EDITOR']);

export type BoardRole = z.infer<typeof BoardRoleSchema>;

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
