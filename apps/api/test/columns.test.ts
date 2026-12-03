import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { signUp } from './auth-helper';

describe('columns', () => {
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

  async function createBoard(cookie: string) {
    const res = await api()
      .post('/api/boards')
      .set('Cookie', cookie)
      .send({ name: 'Roadmap' });
    expect(res.status).toBe(201);
    return res.body as { id: string };
  }

  async function addColumn(cookie: string, boardId: string, name: string) {
    const res = await api()
      .post(`/api/boards/${boardId}/columns`)
      .set('Cookie', cookie)
      .send({ name });
    expect(res.status).toBe(201);
    return res.body as { id: string; name: string };
  }

  async function columnNames(cookie: string, boardId: string) {
    const res = await api().get(`/api/boards/${boardId}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    return (res.body as { columns: { name: string }[] }).columns.map(
      (c) => c.name,
    );
  }

  it('reads a new Board with no Columns', async () => {
    const user = await signUp(app);
    const board = await createBoard(user.cookie);

    const res = await api()
      .get(`/api/boards/${board.id}`)
      .set('Cookie', user.cookie);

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

  it('adds each Column at the end of the Board', async () => {
    const user = await signUp(app);
    const board = await createBoard(user.cookie);

    const todo = await addColumn(user.cookie, board.id, '  To do  ');
    await addColumn(user.cookie, board.id, 'Doing');
    await addColumn(user.cookie, board.id, 'Done');

    expect(todo).toEqual({ id: expect.any(String), name: 'To do' });
    expect(await columnNames(user.cookie, board.id)).toEqual([
      'To do',
      'Doing',
      'Done',
    ]);
  });

  it('rejects an empty Column name with a field error', async () => {
    const user = await signUp(app);
    const board = await createBoard(user.cookie);

    const res = await api()
      .post(`/api/boards/${board.id}/columns`)
      .set('Cookie', user.cookie)
      .send({ name: '   ' });

    expect(res.status).toBe(400);
    expect(res.body.errors[0]).toMatchObject({
      path: ['name'],
      message: 'Column name is required',
    });
  });

  it('renames a Column', async () => {
    const user = await signUp(app);
    const board = await createBoard(user.cookie);
    const column = await addColumn(user.cookie, board.id, 'Old');

    const res = await api()
      .patch(`/api/columns/${column.id}`)
      .set('Cookie', user.cookie)
      .send({ name: 'New' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: column.id, name: 'New' });
    expect(await columnNames(user.cookie, board.id)).toEqual(['New']);
  });

  it('deletes a Column', async () => {
    const user = await signUp(app);
    const board = await createBoard(user.cookie);
    const doomed = await addColumn(user.cookie, board.id, 'Doomed');
    await addColumn(user.cookie, board.id, 'Kept');

    const res = await api()
      .delete(`/api/columns/${doomed.id}`)
      .set('Cookie', user.cookie);

    expect(res.status).toBe(204);
    expect(await columnNames(user.cookie, board.id)).toEqual(['Kept']);
  });

  it('deletes the Cards of a deleted Column', async () => {
    const user = await signUp(app);
    const board = await createBoard(user.cookie);
    const column = await addColumn(user.cookie, board.id, 'Doomed');
    const card = await api()
      .post(`/api/columns/${column.id}/cards`)
      .set('Cookie', user.cookie)
      .send({ title: 'Write spec' });

    await api().delete(`/api/columns/${column.id}`).set('Cookie', user.cookie);
    const edit = await api()
      .patch(`/api/cards/${card.body.id}`)
      .set('Cookie', user.cookie)
      .send({ title: 'Gone' });

    expect(card.status).toBe(201);
    expect(edit.status).toBe(404);
  });

  it('answers 404 to a non-Board-Member on every Column endpoint', async () => {
    const owner = await signUp(app);
    const stranger = await signUp(app);
    const board = await createBoard(owner.cookie);
    const column = await addColumn(owner.cookie, board.id, 'Mine');

    const add = await api()
      .post(`/api/boards/${board.id}/columns`)
      .set('Cookie', stranger.cookie)
      .send({ name: 'Intruder' });
    const rename = await api()
      .patch(`/api/columns/${column.id}`)
      .set('Cookie', stranger.cookie)
      .send({ name: 'Hijacked' });
    const remove = await api()
      .delete(`/api/columns/${column.id}`)
      .set('Cookie', stranger.cookie);

    expect([add.status, rename.status, remove.status]).toEqual([404, 404, 404]);
    expect(await columnNames(owner.cookie, board.id)).toEqual(['Mine']);
  });

  it('answers 404 for an unknown Column', async () => {
    const user = await signUp(app);

    const res = await api()
      .patch('/api/columns/no-such-column')
      .set('Cookie', user.cookie)
      .send({ name: 'Ghost' });

    expect(res.status).toBe(404);
  });

  it('needs a session', async () => {
    const res = await api()
      .post('/api/boards/any/columns')
      .send({ name: 'Anon' });

    expect(res.status).toBe(401);
  });

  it('documents the Column endpoints in Swagger', async () => {
    const res = await api().get('/api/docs-json');

    expect(
      Object.keys(res.body.paths['/api/boards/{boardId}/columns']),
    ).toEqual(['post']);
    expect(Object.keys(res.body.paths['/api/columns/{id}'])).toEqual(
      expect.arrayContaining(['patch', 'delete']),
    );
    expect(Object.keys(res.body.paths['/api/columns/{id}/move'])).toEqual([
      'post',
    ]);
  });
});
