import type { ConfigService } from '@nestjs/config';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { openAPI } from 'better-auth/plugins';
import type { Env } from '../env';
import type { PrismaService } from '../prisma/prisma.service';

export function createAuth(
  prisma: PrismaService,
  config: ConfigService<Env, true>,
) {
  const githubClientId = config.get('GITHUB_CLIENT_ID', { infer: true });
  const githubClientSecret = config.get('GITHUB_CLIENT_SECRET', {
    infer: true,
  });
  return betterAuth({
    baseURL: config.get('BETTER_AUTH_URL', { infer: true }),
    basePath: '/api/auth',
    secret: config.get('BETTER_AUTH_SECRET', { infer: true }),
    database: prismaAdapter(prisma, { provider: 'postgresql' }),
    emailAndPassword: { enabled: true },
    // validateEnv guarantees both or neither. The OAuth callback is BETTER_AUTH_URL + /api/auth/callback/github,
    // so it goes through the web proxy (ADR 0001).
    socialProviders:
      githubClientId && githubClientSecret
        ? {
            github: {
              clientId: githubClientId,
              clientSecret: githubClientSecret,
            },
          }
        : {},
    // Built-in limiter, not @nestjs/throttler: auth routes are not Nest controllers, so Nest guards never run on them.
    // Defaults allow 3 requests per 10s per IP on /sign-in* and /sign-up*.
    // shortcut: memory store is per process, switch to `storage: 'database'` when running more than one API instance.
    // shortcut: the client IP comes from X-Forwarded-For as sent, which a client can spoof and the Next rewrite
    // does not set; set `advanced.ipAddress.trustedProxies` once the hosting chain is known (#14).
    rateLimit: { enabled: true },
    // Cookies are httpOnly and SameSite=Lax by default, and Secure (with a `__Secure-` prefix) whenever BETTER_AUTH_URL is https.
    // Serves the auth API reference at /api/auth/reference.
    plugins: [openAPI()],
  });
}
