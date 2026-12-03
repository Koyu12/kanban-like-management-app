import { z } from 'zod';

export const EnvSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  PORT: z.coerce.number().int().positive().default(4000),
  // Signs session cookies; generate with `openssl rand -base64 32`.
  BETTER_AUTH_SECRET: z.string().min(32),
  // The origin the browser sees (the web app), since it proxies /api/* (ADR 0001). https makes session cookies Secure.
  BETTER_AUTH_URL: z.url(),
});

export type Env = z.infer<typeof EnvSchema>;

// Used by ConfigModule at boot: invalid config stops the API before it listens.
export function validateEnv(raw: Record<string, unknown>): Env {
  const result = EnvSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(
      `Invalid environment variables:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
