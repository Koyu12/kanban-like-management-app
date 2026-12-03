import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { signUp } from './auth-helper';

describe('board members', () => {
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
    return res.body as { id: string };
  }

  it('lists the Owner as the only Board Member of a new Board', async () => {
    const owner = await signUp(app, { name: 'Olive Owner' });
    const board = await createBoard(owner.cookie);

    const res = await api()
      .get(`/api/boards/${board.id}/members`)
      .set('Cookie', owner.cookie);

    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      {
        userId: expect.any(String),
        name: 'Olive Owner',
        email: owner.email,
        role: 'OWNER',
      },
    ]);
  });

  async function addMember(cookie: string, boardId: string, email: string) {
    return api()
      .post(`/api/boards/${boardId}/members`)
      .set('Cookie', cookie)
      .send({ email });
  }

  it('adds a User by email as an Editor who then sees the Board', async () => {
    const owner = await signUp(app);
    const editor = await signUp(app, { name: 'Eddie Editor' });
    const board = await createBoard(owner.cookie, 'Shared');

    const res = await addMember(
      owner.cookie,
      board.id,
      `  ${editor.email.toUpperCase()} `,
    );
    const members = await api()
      .get(`/api/boards/${board.id}/members`)
      .set('Cookie', editor.cookie);
    const boards = await api().get('/api/boards').set('Cookie', editor.cookie);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      userId: expect.any(String),
      name: 'Eddie Editor',
      email: editor.email,
      role: 'EDITOR',
    });
    expect(members.body.map((m: { role: string }) => m.role)).toEqual([
      'OWNER',
      'EDITOR',
    ]);
    expect(boards.body).toEqual([
      { id: board.id, name: 'Shared', role: 'EDITOR' },
    ]);
  });

  it('asks the Owner to have an unknown email sign up first', async () => {
    const owner = await signUp(app);
    const board = await createBoard(owner.cookie);

    const res = await addMember(owner.cookie, board.id, 'nobody@example.com');

    expect(res.status).toBe(400);
    expect(res.body.message).toBe(
      'No User has this email. Ask them to sign up first.',
    );
  });

  it('refuses to add someone who is already a Board Member', async () => {
    const owner = await signUp(app);
    const editor = await signUp(app);
    const board = await createBoard(owner.cookie);
    await addMember(owner.cookie, board.id, editor.email);

    const again = await addMember(owner.cookie, board.id, editor.email);
    const self = await addMember(owner.cookie, board.id, owner.email);

    expect([again.status, self.status]).toEqual([409, 409]);
    expect(again.body.message).toBe('This User is already a Board Member.');
  });

  /** A Board with an Owner and one Editor, plus every member's userId. */
  async function sharedBoard() {
    const owner = await signUp(app);
    const editor = await signUp(app);
    const board = await createBoard(owner.cookie);
    const added = await addMember(owner.cookie, board.id, editor.email);
    const members = await api()
      .get(`/api/boards/${board.id}/members`)
      .set('Cookie', owner.cookie);
    const ownerId = (members.body as { userId: string; role: string }[]).find(
      (m) => m.role === 'OWNER',
    )!.userId;
    return { owner, editor, board, ownerId, editorId: added.body.userId };
  }

  it('lets the Owner remove an Editor, who then loses access', async () => {
    const { owner, editor, board, editorId } = await sharedBoard();

    const res = await api()
      .delete(`/api/boards/${board.id}/members/${editorId}`)
      .set('Cookie', owner.cookie);
    const read = await api()
      .get(`/api/boards/${board.id}`)
      .set('Cookie', editor.cookie);
    const boards = await api().get('/api/boards').set('Cookie', editor.cookie);
    const members = await api()
      .get(`/api/boards/${board.id}/members`)
      .set('Cookie', owner.cookie);

    expect(res.status).toBe(204);
    expect(read.status).toBe(404);
    expect(boards.body).toEqual([]);
    expect(members.body.map((m: { role: string }) => m.role)).toEqual([
      'OWNER',
    ]);
  });

  it('prevents the Owner from removing themselves', async () => {
    const { owner, board, ownerId } = await sharedBoard();

    const res = await api()
      .delete(`/api/boards/${board.id}/members/${ownerId}`)
      .set('Cookie', owner.cookie);
    const read = await api()
      .get(`/api/boards/${board.id}`)
      .set('Cookie', owner.cookie);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('The Owner cannot remove themselves.');
    expect(read.body.role).toBe('OWNER');
  });

  it('answers 404 when removing a User who is not a Board Member', async () => {
    const { owner, board } = await sharedBoard();

    const res = await api()
      .delete(`/api/boards/${board.id}/members/no-such-user`)
      .set('Cookie', owner.cookie);

    expect(res.status).toBe(404);
  });

  it('forbids Editors to add or remove Board Members', async () => {
    const { editor, board, ownerId, editorId } = await sharedBoard();
    const other = await signUp(app);

    const statuses = [
      (await addMember(editor.cookie, board.id, other.email)).status,
      (
        await api()
          .delete(`/api/boards/${board.id}/members/${ownerId}`)
          .set('Cookie', editor.cookie)
      ).status,
      (
        await api()
          .delete(`/api/boards/${board.id}/members/${editorId}`)
          .set('Cookie', editor.cookie)
      ).status,
    ];
    const members = await api()
      .get(`/api/boards/${board.id}/members`)
      .set('Cookie', editor.cookie);

    expect(statuses).toEqual([403, 403, 403]);
    expect(members.body).toHaveLength(2);
  });

  it('answers 404 to a non-Board-Member on every Board Member endpoint', async () => {
    const { board, editorId } = await sharedBoard();
    const stranger = await signUp(app);
    const url = `/api/boards/${board.id}/members`;

    const statuses = [
      (await api().get(url).set('Cookie', stranger.cookie)).status,
      (await addMember(stranger.cookie, board.id, stranger.email)).status,
      (await api().delete(`${url}/${editorId}`).set('Cookie', stranger.cookie))
        .status,
    ];

    expect(statuses).toEqual([404, 404, 404]);
  });

  it('documents the Board Member endpoints in Swagger', async () => {
    const res = await api().get('/api/docs-json');

    expect(
      Object.keys(res.body.paths['/api/boards/{boardId}/members']),
    ).toEqual(expect.arrayContaining(['get', 'post']));
    expect(
      Object.keys(res.body.paths['/api/boards/{boardId}/members/{userId}']),
    ).toEqual(['delete']);
  });
});
