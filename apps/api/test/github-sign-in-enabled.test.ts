import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { nextClientIp } from './auth-helper';

describe('GitHub sign-in with credentials', () => {
  let app: INestApplication;

  beforeAll(async () => {
    // ConfigModule reads the env when the app module is first imported, so stub before importing.
    vi.stubEnv('GITHUB_CLIENT_ID', 'test-github-client-id');
    vi.stubEnv('GITHUB_CLIENT_SECRET', 'test-github-client-secret');
    const { createApp } = await import('../src/app.js');
    app = await createApp();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it('reports GitHub as enabled', async () => {
    const res = await request(app.getHttpServer()).get('/api/sign-in-methods');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ github: true });
  });

  it('starts GitHub OAuth with a callback through the web proxy', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/sign-in/social')
      .set('X-Forwarded-For', nextClientIp())
      .send({ provider: 'github', callbackURL: '/boards' });

    expect(res.status).toBe(200);
    const url = new URL(res.body.url);
    expect(url.origin + url.pathname).toBe(
      'https://github.com/login/oauth/authorize',
    );
    expect(url.searchParams.get('client_id')).toBe('test-github-client-id');
    expect(url.searchParams.get('redirect_uri')).toBe(
      'http://localhost:3000/api/auth/callback/github',
    );
  });
});
