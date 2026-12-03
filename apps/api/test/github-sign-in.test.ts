import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';

describe('GitHub sign-in without credentials', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createApp();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports GitHub as disabled to signed-out visitors', async () => {
    const res = await request(app.getHttpServer()).get('/api/sign-in-methods');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ github: false });
  });

  it('documents the sign-in methods endpoint in the OpenAPI document', async () => {
    const res = await request(app.getHttpServer()).get('/api/docs-json');

    expect(res.body.paths).toHaveProperty('/api/sign-in-methods');
  });
});

describe('GitHub sign-in with half its credentials', () => {
  afterAll(() => {
    vi.unstubAllEnvs();
  });

  it('refuses to boot', async () => {
    vi.stubEnv('GITHUB_CLIENT_ID', 'test-github-client-id');
    vi.resetModules();

    await expect(
      import('../src/app.js').then(({ createApp }) => createApp()),
    ).rejects.toThrow(
      'Set both GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET, or neither',
    );
  });
});
