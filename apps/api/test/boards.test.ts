import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { signUp } from './auth-helper';

describe('boards', () => {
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

  async function createBoard(cookie: string, name = 'Roadmap') {
    const res = await api()
      .post('/api/boards')
      .set('Cookie', cookie)
      .send({ name });
    expect(res.status).toBe(201);
    return res.body as { id: string; name: string; role: string };
  }

  it('creates a Board with the User as Owner and lists it', async () => {
    const user = await signUp(app);

    const created = await createBoard(user.cookie, 'Roadmap');
    const list = await api().get('/api/boards').set('Cookie', user.cookie);

    expect(created).toMatchObject({ name: 'Roadmap', role: 'OWNER' });
    expect(created.id).toEqual(expect.any(String));
    expect(list.status).toBe(200);
    expect(list.body).toEqual([
      { id: created.id, name: 'Roadmap', role: 'OWNER' },
    ]);
  });

  it("lists only the User's own Boards", async () => {
    const alice = await signUp(app);
    const bob = await signUp(app);
    await createBoard(alice.cookie, 'Alice board');

    const list = await api().get('/api/boards').set('Cookie', bob.cookie);

    expect(list.body).toEqual([]);
  });

  it('reads a Board with the reader role', async () => {
    const user = await signUp(app);
    const board = await createBoard(user.cookie, 'Roadmap');

    const res = await api()
      .get(`/api/boards/${board.id}`)
      .set('Cookie', user.cookie);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: board.id,
      name: 'Roadmap',
      role: 'OWNER',
      members: [
        {
          userId: expect.any(String),
          name: user.name,
          email: user.email,
          role: 'OWNER',
        },
      ],
      columns: [],
      labels: [],
    });
  });

  it('renames a Board', async () => {
    const user = await signUp(app);
    const board = await createBoard(user.cookie, 'Old name');

    const res = await api()
      .patch(`/api/boards/${board.id}`)
      .set('Cookie', user.cookie)
      .send({ name: '  New name  ' });
    const read = await api()
      .get(`/api/boards/${board.id}`)
      .set('Cookie', user.cookie);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: board.id, name: 'New name', role: 'OWNER' });
    expect(read.body.name).toBe('New name');
  });

  it('lets the Owner delete a Board', async () => {
    const user = await signUp(app);
    const board = await createBoard(user.cookie);

    const res = await api()
      .delete(`/api/boards/${board.id}`)
      .set('Cookie', user.cookie);
    const read = await api()
      .get(`/api/boards/${board.id}`)
      .set('Cookie', user.cookie);
    const list = await api().get('/api/boards').set('Cookie', user.cookie);

    expect(res.status).toBe(204);
    expect(read.status).toBe(404);
    expect(list.body).toEqual([]);
  });

  it('deletes the Columns, Cards, Labels and Board Members with the Board', async () => {
    const owner = await signUp(app);
    const editor = await signUp(app);
    const board = await createBoard(owner.cookie);
    await api()
      .post(`/api/boards/${board.id}/members`)
      .set('Cookie', owner.cookie)
      .send({ email: editor.email });
    const column = await api()
      .post(`/api/boards/${board.id}/columns`)
      .set('Cookie', owner.cookie)
      .send({ name: 'To do' });
    const card = await api()
      .post(`/api/columns/${column.body.id}/cards`)
      .set('Cookie', owner.cookie)
      .send({ title: 'Write spec' });
    const label = await api()
      .post(`/api/boards/${board.id}/labels`)
      .set('Cookie', owner.cookie)
      .send({ name: 'Bug', color: '#e11d48' });

    const res = await api()
      .delete(`/api/boards/${board.id}`)
      .set('Cookie', owner.cookie);

    expect(res.status).toBe(204);
    const statuses = [
      (
        await api()
          .patch(`/api/columns/${column.body.id}`)
          .set('Cookie', owner.cookie)
          .send({ name: 'Gone' })
      ).status,
      (
        await api()
          .patch(`/api/cards/${card.body.id}`)
          .set('Cookie', owner.cookie)
          .send({ title: 'Gone' })
      ).status,
      (
        await api()
          .patch(`/api/labels/${label.body.id}`)
          .set('Cookie', owner.cookie)
          .send({ name: 'Gone' })
      ).status,
    ];
    expect(statuses).toEqual([404, 404, 404]);
    const editorBoards = await api()
      .get('/api/boards')
      .set('Cookie', editor.cookie);
    expect(editorBoards.body).toEqual([]);
  });

  it('lets an Editor rename but not delete a Board', async () => {
    const owner = await signUp(app);
    const editor = await signUp(app);
    const board = await createBoard(owner.cookie, 'Shared');
    await api()
      .post(`/api/boards/${board.id}/members`)
      .set('Cookie', owner.cookie)
      .send({ email: editor.email });
    const url = `/api/boards/${board.id}`;

    const rename = await api()
      .patch(url)
      .set('Cookie', editor.cookie)
      .send({ name: 'Renamed' });
    const del = await api().delete(url).set('Cookie', editor.cookie);
    const read = await api().get(url).set('Cookie', owner.cookie);

    expect(rename.status).toBe(200);
    expect(del.status).toBe(403);
    expect(read.body.name).toBe('Renamed');
  });

  it('answers 404 to a non-Board-Member on every Board endpoint', async () => {
    const owner = await signUp(app);
    const stranger = await signUp(app);
    const board = await createBoard(owner.cookie, 'Private');
    const url = `/api/boards/${board.id}`;

    const statuses = [
      (await api().get(url).set('Cookie', stranger.cookie)).status,
      (
        await api()
          .patch(url)
          .set('Cookie', stranger.cookie)
          .send({ name: 'Hijacked' })
      ).status,
      (await api().delete(url).set('Cookie', stranger.cookie)).status,
    ];
    const read = await api().get(url).set('Cookie', owner.cookie);

    expect(statuses).toEqual([404, 404, 404]);
    expect(read.body.name).toBe('Private');
  });

  it('answers 404 for a Board that does not exist', async () => {
    const user = await signUp(app);

    const res = await api()
      .get('/api/boards/no-such-board')
      .set('Cookie', user.cookie);

    expect(res.status).toBe(404);
  });

  it.each([
    ['create', 'post', '/api/boards'],
    ['rename', 'patch', null],
  ] as const)(
    'rejects an empty name on %s with a field error',
    async (_, method, path) => {
      const user = await signUp(app);
      const board = await createBoard(user.cookie);

      const server = api();
      const res = await server[method](path ?? `/api/boards/${board.id}`)
        .set('Cookie', user.cookie)
        .send({ name: '   ' });

      expect(res.status).toBe(400);
      expect(res.body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ['name'],
            message: 'Board name is required',
          }),
        ]),
      );
    },
  );

  it('requires a session', async () => {
    const res = await api().get('/api/boards');

    expect(res.status).toBe(401);
  });

  it('documents the Board endpoints in Swagger', async () => {
    const res = await api().get('/api/docs-json');

    expect(Object.keys(res.body.paths['/api/boards'])).toEqual(
      expect.arrayContaining(['get', 'post']),
    );
    expect(Object.keys(res.body.paths['/api/boards/{id}'])).toEqual(
      expect.arrayContaining(['get', 'patch', 'delete']),
    );
    expect(Object.keys(res.body.components.schemas)).toEqual(
      expect.arrayContaining(['BoardInputDto', 'BoardSummaryDto_Output']),
    );
  });
});
