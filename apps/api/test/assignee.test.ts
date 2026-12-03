import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { signUp } from './auth-helper';

type Card = { id: string; assigneeId: string | null };
type Board = {
  members: { userId: string; email: string }[];
  columns: { cards: Card[] }[];
};

describe('assignee', () => {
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

  async function readBoard(cookie: string, boardId: string) {
    const res = await api().get(`/api/boards/${boardId}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    return res.body as Board;
  }

  /** An Owner and an Editor sharing a Board with one Card on it. */
  async function setUp() {
    const owner = await signUp(app);
    const editor = await signUp(app);
    const board = await api()
      .post('/api/boards')
      .set('Cookie', owner.cookie)
      .send({ name: 'Roadmap' });
    const boardId = board.body.id as string;
    const added = await api()
      .post(`/api/boards/${boardId}/members`)
      .set('Cookie', owner.cookie)
      .send({ email: editor.email });
    expect(added.status).toBe(201);
    const column = await api()
      .post(`/api/boards/${boardId}/columns`)
      .set('Cookie', owner.cookie)
      .send({ name: 'To do' });
    const card = await api()
      .post(`/api/columns/${column.body.id}/cards`)
      .set('Cookie', owner.cookie)
      .send({ title: 'Write spec' });
    return {
      owner,
      editor,
      boardId,
      editorId: added.body.userId as string,
      cardId: card.body.id as string,
    };
  }

  function assign(cookie: string, cardId: string, assigneeId: string | null) {
    return api()
      .patch(`/api/cards/${cardId}`)
      .set('Cookie', cookie)
      .send({ assigneeId });
  }

  it('reads the Board with its Board Members as Assignee choices', async () => {
    const { owner, editor, boardId } = await setUp();

    const board = await readBoard(owner.cookie, boardId);

    expect(board.members.map((m) => m.email)).toEqual([
      owner.email,
      editor.email,
    ]);
  });

  it('assigns a Card to a Board Member and unassigns it', async () => {
    const { owner, editor, boardId, editorId, cardId } = await setUp();

    const assigned = await assign(editor.cookie, cardId, editorId);
    const afterAssign = await readBoard(owner.cookie, boardId);
    const unassigned = await assign(owner.cookie, cardId, null);
    const afterUnassign = await readBoard(owner.cookie, boardId);

    expect(assigned.status).toBe(200);
    expect(assigned.body.assigneeId).toBe(editorId);
    expect(afterAssign.columns[0]?.cards[0]?.assigneeId).toBe(editorId);
    expect(unassigned.status).toBe(200);
    expect(unassigned.body.assigneeId).toBeNull();
    expect(afterUnassign.columns[0]?.cards[0]?.assigneeId).toBeNull();
  });

  it('rejects an Assignee who is not a Board Member with 400', async () => {
    const { owner, boardId, cardId } = await setUp();
    const stranger = await signUp(app);
    const me = await api().get('/api/users/me').set('Cookie', stranger.cookie);

    const res = await assign(owner.cookie, cardId, me.body.id);
    const unknown = await assign(owner.cookie, cardId, 'no-such-user');
    const empty = await assign(owner.cookie, cardId, '');

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('The Assignee must be a Board Member.');
    expect(unknown.status).toBe(400);
    expect(empty.status).toBe(400);
    const board = await readBoard(owner.cookie, boardId);
    expect(board.columns[0]?.cards[0]?.assigneeId).toBeNull();
  });

  it('unassigns but keeps the Cards of an Editor the Owner removes', async () => {
    const { owner, editor, boardId, editorId, cardId } = await setUp();
    await assign(owner.cookie, cardId, editorId);
    // The Editor's Card on another Board stays assigned.
    const other = await setUp();
    const otherBoard = await api()
      .post(`/api/boards/${other.boardId}/members`)
      .set('Cookie', other.owner.cookie)
      .send({ email: editor.email });
    expect(otherBoard.status).toBe(201);
    await assign(other.owner.cookie, other.cardId, editorId);

    const res = await api()
      .delete(`/api/boards/${boardId}/members/${editorId}`)
      .set('Cookie', owner.cookie);

    expect(res.status).toBe(204);
    const board = await readBoard(owner.cookie, boardId);
    expect(board.columns[0]?.cards).toEqual([
      expect.objectContaining({ id: cardId, assigneeId: null }),
    ]);
    const kept = await readBoard(other.owner.cookie, other.boardId);
    expect(kept.columns[0]?.cards[0]?.assigneeId).toBe(editorId);
  });
});
