import { z } from 'zod';

export { generateKeyBetween } from 'fractional-indexing';

export const ColumnNameSchema = z
  .string()
  .trim()
  .min(1, 'Column name is required')
  .max(100, 'Column name must be at most 100 characters');

/** Body of add and rename. */
export const ColumnInputSchema = z.object({ name: ColumnNameSchema });

export type ColumnInput = z.infer<typeof ColumnInputSchema>;

/** Positions stay server-side (ADR 0004): lists come back already sorted. */
export const ColumnSchema = z.object({
  id: z.string(),
  name: z.string(),
});

export type Column = z.infer<typeof ColumnSchema>;
