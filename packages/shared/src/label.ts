import { z } from 'zod';

export const LabelNameSchema = z
  .string()
  .trim()
  .min(1, 'Label name is required')
  .max(50, 'Label name must be at most 50 characters');

export const LabelColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Colour must be a hex colour like #e11d48')
  .transform((c) => c.toLowerCase());

/** Body of create. */
export const LabelInputSchema = z.object({
  name: LabelNameSchema,
  color: LabelColorSchema,
});

export type LabelInput = z.infer<typeof LabelInputSchema>;

/** Body of rename / recolour: send only the fields that change. */
export const LabelUpdateSchema = LabelInputSchema.partial();

export type LabelUpdate = z.infer<typeof LabelUpdateSchema>;

export const LabelSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
});

export type Label = z.infer<typeof LabelSchema>;

/** Body of set a Card's Labels: the full set; [] detaches all. Labels must belong to the Card's Board. */
export const CardLabelsSchema = z.object({
  labelIds: z.array(z.string()).max(100),
});

export type CardLabels = z.infer<typeof CardLabelsSchema>;
