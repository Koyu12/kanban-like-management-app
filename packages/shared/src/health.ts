import { z } from 'zod';

// Only sent when the API and its database are both reachable; otherwise the API answers 503.
export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  database: z.literal('up'),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;
