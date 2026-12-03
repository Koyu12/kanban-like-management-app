import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';

let clients = 0;

// Each simulated client gets its own IP, so the per-IP auth rate limit never trips across tests.
export function nextClientIp() {
  clients += 1;
  return `10.0.${Math.floor(clients / 250)}.${(clients % 250) + 1}`;
}

/**
 * Signs up a fresh User through the real Better Auth endpoint.
 * Pass `cookie` as the `Cookie` header to act as that User.
 */
export async function signUp(
  app: INestApplication,
  overrides: { name?: string; email?: string; password?: string } = {},
) {
  const credentials = {
    name: overrides.name ?? 'Test User',
    email: overrides.email ?? `user-${randomUUID()}@example.com`,
    password: overrides.password ?? 'correct horse battery staple',
  };
  const res = await request(app.getHttpServer())
    .post('/api/auth/sign-up/email')
    .set('X-Forwarded-For', nextClientIp())
    .send(credentials);
  if (res.status !== 200) {
    throw new Error(
      `Sign-up failed: ${res.status} ${JSON.stringify(res.body)}`,
    );
  }
  return { ...credentials, cookie: sessionCookie(res) };
}

/** Signs in an existing User; returns the raw response so tests can assert on failures. */
export function signIn(
  app: INestApplication,
  credentials: { email: string; password: string },
  ip = nextClientIp(),
) {
  return request(app.getHttpServer())
    .post('/api/auth/sign-in/email')
    .set('X-Forwarded-For', ip)
    .send(credentials);
}

/** The `name=value` pair of every cookie a response set, ready for a `Cookie` header. */
export function sessionCookie(res: request.Response) {
  const setCookie = res.headers['set-cookie'] as unknown as
    string[] | undefined;
  if (!setCookie?.length) throw new Error('Response set no cookie');
  return setCookie.map((c) => c.split(';')[0]).join('; ');
}
