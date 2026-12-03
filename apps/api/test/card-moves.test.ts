import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { signUp } from './auth-helper';

describe('Card Moves', () => {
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

  /** A fresh User with Cards A, B, C in "To do" and an empty "Done". */
  async function setUp() {
    const user = await signUp(app);
    const board = await api()
      .post('/api/boards')
      .set('Cookie', user.cookie)
      .send({ name: 'Roadmap' });
    const boardId = board.body.id as string;
    const column = async (name: string) =>
      (
        await api()
          .post(`/api/boards/${boardId}/columns`)
          .set('Cookie', user.cookie)
          .send({ name })
      ).body.id as string;
    const todo = await column('To do');
    const done = await column('Done');
    const add = async (title: string) =>
      (
        await api()
          .post(`/api/columns/${todo}/cards`)
          .set('Cookie', user.cookie)
          .send({ title })
      ).body.id as string;
    const ids = { A: await add('A'), B: await add('B'), C: await add('C') };
    return { cookie: user.cookie, boardId, todo, done, ids };
  }

  function move(cookie: string, cardId: string, body: object) {
    return api()
      .post(`/api/cards/${cardId}/move`)
      .set('Cookie', cookie)
      .send(body);
  }

  /** Card titles per Column, as the Board read returns them. */
  async function layout(cookie: string, boardId: string) {
    const res = await api().get(`/api/boards/${boardId}`).set('Cookie', cookie);
    return (
      res.body as { columns: { cards: { title: string }[] }[] }
    ).columns.map((c) => c.cards.map((card) => card.title));
  }

  it('Moves a Card into an empty Column', async () => {
    const { cookie, boardId, done, ids } = await setUp();

    const res = await move(cookie, ids.B, { columnId: done });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: ids.B, title: 'B' });
    expect(await layout(cookie, boardId)).toEqual([['A', 'C'], ['B']]);
  });

  it('Moves a Card to the top, middle and bottom of its Column', async () => {
    const { cookie, boardId, todo, ids } = await setUp();

    const top = await move(cookie, ids.C, { columnId: todo, afterId: ids.A });
    expect(top.status).toBe(200);
    expect(await layout(cookie, boardId)).toEqual([['C', 'A', 'B'], []]);

    await move(cookie, ids.B, {
      columnId: todo,
      beforeId: ids.C,
      afterId: ids.A,
    });
    expect(await layout(cookie, boardId)).toEqual([['C', 'B', 'A'], []]);

    await move(cookie, ids.C, { columnId: todo, beforeId: ids.A });
    expect(await layout(cookie, boardId)).toEqual([['B', 'A', 'C'], []]);
  });

  it('Moves a Card between two Cards of another Column', async () => {
    const { cookie, boardId, done, ids } = await setUp();
    await move(cookie, ids.A, { columnId: done });
    await move(cookie, ids.B, { columnId: done, beforeId: ids.A });

    const res = await move(cookie, ids.C, {
      columnId: done,
      beforeId: ids.A,
      afterId: ids.B,
    });

    expect(res.status).toBe(200);
    expect(await layout(cookie, boardId)).toEqual([[], ['A', 'C', 'B']]);
  });

  it('rejects neighbours that are not Cards of the target Column, in order', async () => {
    const { cookie, boardId, todo, done, ids } = await setUp();

    const statuses = await Promise.all(
      [
        { columnId: done, beforeId: ids.A }, // in another Column
        { columnId: todo, beforeId: ids.B, afterId: ids.B }, // itself
        { columnId: todo, afterId: 'no-such-card' },
        { columnId: todo, beforeId: ids.C, afterId: ids.A }, // wrong order
      ].map(async (body) => (await move(cookie, ids.B, body)).status),
    );

    expect(statuses).toEqual([400, 400, 400, 400]);
    expect(await layout(cookie, boardId)).toEqual([['A', 'B', 'C'], []]);
  });

  it('answers 404 to a non-Board-Member and for a Column on another Board', async () => {
    const { cookie, boardId, done, ids } = await setUp();
    const other = await setUp();
    const stranger = await signUp(app);

    const byStranger = await move(stranger.cookie, ids.A, { columnId: done });
    const toOtherBoard = await move(cookie, ids.A, { columnId: other.done });
    const unknownCard = await move(cookie, 'no-such-card', { columnId: done });

    expect([
      byStranger.status,
      toOtherBoard.status,
      unknownCard.status,
    ]).toEqual([404, 404, 404]);
    expect(await layout(cookie, boardId)).toEqual([['A', 'B', 'C'], []]);
    expect(await layout(other.cookie, other.boardId)).toEqual([
      ['A', 'B', 'C'],
      [],
    ]);
  });
});
