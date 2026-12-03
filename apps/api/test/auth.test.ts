import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { nextClientIp, sessionCookie, signIn, signUp } from './auth-helper';

describe('auth', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createApp();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects "who am I" without a session', async () => {
    const res = await request(app.getHttpServer()).get('/api/users/me');

    expect(res.status).toBe(401);
  });

  it('signs up and answers "who am I" with the new User', async () => {
    const user = await signUp(app, { name: 'Ada Lovelace' });

    const res = await request(app.getHttpServer())
      .get('/api/users/me')
      .set('Cookie', user.cookie);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: 'Ada Lovelace', email: user.email });
    expect(res.body.id).toEqual(expect.any(String));
  });

  it('signs in with email and password and the session works', async () => {
    const user = await signUp(app);

    const signedIn = await signIn(app, user);
    const res = await request(app.getHttpServer())
      .get('/api/users/me')
      .set('Cookie', sessionCookie(signedIn));

    expect(signedIn.status).toBe(200);
    expect(res.body.email).toBe(user.email);
  });

  it('issues an httpOnly, SameSite session cookie', async () => {
    const user = await signUp(app);

    const res = await signIn(app, user);
    const cookie = (res.headers['set-cookie'] as unknown as string[]).find(
      (c) => c.includes('session_token='),
    );

    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  it('rejects a wrong password with a clear error', async () => {
    const user = await signUp(app);

    const res = await signIn(app, {
      email: user.email,
      password: 'wrong password',
    });

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid email or password');
  });

  it('rejects signing up with an already-registered email', async () => {
    const user = await signUp(app);

    const res = await request(app.getHttpServer())
      .post('/api/auth/sign-up/email')
      .set('X-Forwarded-For', nextClientIp())
      .send({
        name: 'Someone',
        email: user.email,
        password: 'another password',
      });

    expect(res.status).toBe(422);
    expect(res.body.message).toMatch(/already exists/i);
  });

  it('ends the session on sign-out', async () => {
    const user = await signUp(app);

    const out = await request(app.getHttpServer())
      .post('/api/auth/sign-out')
      .set('Cookie', user.cookie);
    const res = await request(app.getHttpServer())
      .get('/api/users/me')
      .set('Cookie', user.cookie);

    expect(out.status).toBe(200);
    expect(res.status).toBe(401);
  });

  it('throttles repeated failed sign-ins from one client', async () => {
    const user = await signUp(app);
    const ip = nextClientIp();
    const wrong = { email: user.email, password: 'wrong password' };

    const statuses: number[] = [];
    for (let i = 0; i < 4; i++)
      statuses.push((await signIn(app, wrong, ip)).status);

    expect(statuses).toEqual([401, 401, 401, 429]);
  });

  it.each(['/api/health', '/api/auth/get-session'])(
    'sets security headers on %s',
    async (path) => {
      const res = await request(app.getHttpServer()).get(path);

      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-powered-by']).toBeUndefined();
    },
  );

  it('serves the auth API reference and links it from Swagger', async () => {
    const reference = await request(app.getHttpServer()).get(
      '/api/auth/reference',
    );
    const swagger = await request(app.getHttpServer()).get('/api/docs-json');

    expect(reference.status).toBe(200);
    expect(swagger.body.info.description).toContain('/api/auth/reference');
  });

  it('marks session-protected endpoints with the cookie security scheme', async () => {
    const res = await request(app.getHttpServer()).get('/api/docs-json');

    expect(res.body.components.securitySchemes).toHaveProperty('cookie');
    expect(res.body.paths['/api/users/me'].get.security).toEqual([
      { cookie: [] },
    ]);
    expect(res.body.paths['/api/health'].get.security).toBeUndefined();
  });
});
