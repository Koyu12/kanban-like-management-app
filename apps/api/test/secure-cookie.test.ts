import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { signIn, signUp } from './auth-helper';

describe('session cookie when served over https', () => {
  let app: INestApplication;

  beforeAll(async () => {
    // ConfigModule reads the env when the app module is first imported, so stub before importing.
    vi.stubEnv('BETTER_AUTH_URL', 'https://kanban.example.com');
    const { createApp } = await import('../src/app.js');
    app = await createApp();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it('is Secure, httpOnly and SameSite', async () => {
    const user = await signUp(app);

    const res = await signIn(app, user);
    const cookie = (res.headers['set-cookie'] as unknown as string[]).find(
      (c) => c.startsWith('__Secure-better-auth.session_token='),
    );

    expect(cookie).toMatch(/; Secure/i);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });
});
