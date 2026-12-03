import { z } from 'zod';

// Which optional sign-in methods the API has credentials for; email and password is always on.
export const SignInMethodsSchema = z.object({
  github: z.boolean(),
});

export type SignInMethods = z.infer<typeof SignInMethodsSchema>;
