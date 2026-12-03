import { z } from 'zod';

// Which optional sign-in methods the API has credentials for; email and password is always on.
export const SignInMethodsSchema = z.object({
  github: z.boolean(),
});

export type SignInMethods = z.infer<typeof SignInMethodsSchema>;

/** Better Auth's answer to starting GitHub sign-in: the GitHub page to send the User to. */
export const SocialSignInSchema = z.object({ url: z.string() });
