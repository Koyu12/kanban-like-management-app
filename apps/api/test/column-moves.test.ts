import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { signUp } from './auth-helper';

describe('Column Moves', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createApp();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  function api() {
    return request(app.getHttpServer());
  }

  /** A fresh User with a Board holding Columns A, B, C. */
  async function setUp() {
    const user = await signUp(app);
    const board = await api()
      .post('/api/boards')
      .set('Cookie', user.cookie)
      .send({ name: 'Roadmap' });
    const boardId = board.body.id as string;
    const add = async (name: string) =>
      (
        await api()
          .post(`/api/boards/${boardId}/columns`)
          .set('Cookie', user.cookie)
          .send({ name })
      ).body.id as string;
    const ids = { A: await add('A'), B: await add('B'), C: await add('C') };
    return { cookie: user.cookie, boardId, ids };
  }

  function move(cookie: string, columnId: string, body: object) {
    return api()
      .post(`/api/columns/${columnId}/move`)
      .set('Cookie', cookie)
      .send(body);
  }

  /** Column names in order, as the Board read returns them. */
  async function positions(cookie: string, boardId: string) {
    const res = await api().get(`/api/boards/${boardId}`).set('Cookie', cookie);
    return (res.body as { columns: { name: string }[] }).columns.map(
      (c) => c.name,
    );
  }

  it('Moves a Column to the start', async () => {
    const { cookie, boardId, ids } = await setUp();

    const res = await move(cookie, ids.C, { afterId: ids.A });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: ids.C, name: 'C' });
    expect(await positions(cookie, boardId)).toEqual(['C', 'A', 'B']);
  });

  it('Moves a Column to the middle and the end', async () => {
    const { cookie, boardId, ids } = await setUp();

    const middle = await move(cookie, ids.A, {
      beforeId: ids.B,
      afterId: ids.C,
    });
    expect(middle.status).toBe(200);
    expect(await positions(cookie, boardId)).toEqual(['B', 'A', 'C']);

    const end = await move(cookie, ids.B, { beforeId: ids.C });
    expect(end.status).toBe(200);
    expect(await positions(cookie, boardId)).toEqual(['A', 'C', 'B']);
  });

  it('rejects neighbours that are not Columns of the same Board, in order', async () => {
    const { cookie, boardId, ids } = await setUp();
    const other = await setUp();

    const statuses = await Promise.all(
      [
        { beforeId: other.ids.A }, // on another Board
        { beforeId: ids.B }, // itself
        { afterId: 'no-such-column' },
        { beforeId: ids.C, afterId: ids.A }, // wrong order
      ].map(async (body) => (await move(cookie, ids.B, body)).status),
    );

    expect(statuses).toEqual([400, 400, 400, 400]);
    expect(await positions(cookie, boardId)).toEqual(['A', 'B', 'C']);
  });

  it('answers 404 to a non-Board-Member and for an unknown Column', async () => {
    const { cookie, boardId, ids } = await setUp();
    const stranger = await signUp(app);

    const byStranger = await move(stranger.cookie, ids.A, { beforeId: ids.C });
    const unknown = await move(cookie, 'no-such-column', {});

    expect([byStranger.status, unknown.status]).toEqual([404, 404]);
    expect(await positions(cookie, boardId)).toEqual(['A', 'B', 'C']);
  });
});
