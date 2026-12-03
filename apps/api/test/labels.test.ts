import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { signUp } from './auth-helper';

type Label = { id: string; name: string; color: string };
type Card = { id: string; title: string; labelIds: string[] };
type Board = { labels: Label[]; columns: { cards: Card[] }[] };

describe('labels', () => {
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

  /** A fresh User with one Board, one Column and one Card. */
  async function setUp() {
    const user = await signUp(app);
    const board = await api()
      .post('/api/boards')
      .set('Cookie', user.cookie)
      .send({ name: 'Roadmap' });
    const column = await api()
      .post(`/api/boards/${board.body.id}/columns`)
      .set('Cookie', user.cookie)
      .send({ name: 'To do' });
    const card = await api()
      .post(`/api/columns/${column.body.id}/cards`)
      .set('Cookie', user.cookie)
      .send({ title: 'Write spec' });
    return {
      user,
      boardId: board.body.id as string,
      cardId: card.body.id as string,
    };
  }

  async function addLabel(
    cookie: string,
    boardId: string,
    name: string,
    color = '#ff0000',
  ) {
    const res = await api()
      .post(`/api/boards/${boardId}/labels`)
      .set('Cookie', cookie)
      .send({ name, color });
    expect(res.status).toBe(201);
    return res.body as Label;
  }

  async function readBoard(cookie: string, boardId: string) {
    const res = await api().get(`/api/boards/${boardId}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    return res.body as Board;
  }

  it('creates a Label on a Board', async () => {
    const { user, boardId } = await setUp();

    const label = await addLabel(user.cookie, boardId, '  Bug  ', '#e11d48');

    expect(label).toEqual({
      id: expect.any(String),
      name: 'Bug',
      color: '#e11d48',
    });
    expect((await readBoard(user.cookie, boardId)).labels).toEqual([label]);
  });

  it('renames and recolours a Label', async () => {
    const { user, boardId } = await setUp();
    const label = await addLabel(user.cookie, boardId, 'Bug');

    const renamed = await api()
      .patch(`/api/labels/${label.id}`)
      .set('Cookie', user.cookie)
      .send({ name: 'Defect' });
    const recoloured = await api()
      .patch(`/api/labels/${label.id}`)
      .set('Cookie', user.cookie)
      .send({ color: '#2563EB' });

    expect(renamed.status).toBe(200);
    expect(recoloured.body).toEqual({
      id: label.id,
      name: 'Defect',
      color: '#2563eb',
    });
    expect((await readBoard(user.cookie, boardId)).labels).toEqual([
      recoloured.body,
    ]);
  });

  it('rejects an empty name and a colour that is not hex', async () => {
    const { user, boardId } = await setUp();

    const res = await api()
      .post(`/api/boards/${boardId}/labels`)
      .set('Cookie', user.cookie)
      .send({ name: ' ', color: 'red' });

    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).toContain('Label name is required');
    expect(JSON.stringify(res.body)).toContain('Colour must be a hex colour');
  });

  it('hides Labels from Users who are not Board Members', async () => {
    const { user, boardId } = await setUp();
    const label = await addLabel(user.cookie, boardId, 'Bug');
    const stranger = await signUp(app);

    const add = await api()
      .post(`/api/boards/${boardId}/labels`)
      .set('Cookie', stranger.cookie)
      .send({ name: 'Mine', color: '#000000' });
    const edit = await api()
      .patch(`/api/labels/${label.id}`)
      .set('Cookie', stranger.cookie)
      .send({ name: 'Mine' });
    const del = await api()
      .delete(`/api/labels/${label.id}`)
      .set('Cookie', stranger.cookie);

    expect([add.status, edit.status, del.status]).toEqual([404, 404, 404]);
    expect((await readBoard(user.cookie, boardId)).labels).toEqual([label]);
  });

  function setLabels(cookie: string, cardId: string, labelIds: string[]) {
    return api()
      .put(`/api/cards/${cardId}/labels`)
      .set('Cookie', cookie)
      .send({ labelIds });
  }

  /** The one Card of a `setUp()` Board. */
  async function cardIn(cookie: string, boardId: string) {
    const [card] = (await readBoard(cookie, boardId)).columns.flatMap(
      (c) => c.cards,
    );
    if (!card) throw new Error('Card missing');
    return card;
  }

  it('attaches and detaches Labels on a Card', async () => {
    const { user, boardId, cardId } = await setUp();
    const bug = await addLabel(user.cookie, boardId, 'Bug');
    const ux = await addLabel(user.cookie, boardId, 'UX');

    const attached = await setLabels(user.cookie, cardId, [bug.id, ux.id]);

    expect(attached.status).toBe(200);
    expect(attached.body.id).toBe(cardId);
    expect([...attached.body.labelIds].sort()).toEqual([bug.id, ux.id].sort());
    expect([...(await cardIn(user.cookie, boardId)).labelIds].sort()).toEqual(
      [bug.id, ux.id].sort(),
    );

    const detached = await setLabels(user.cookie, cardId, [ux.id]);

    expect(detached.body.labelIds).toEqual([ux.id]);
    expect((await cardIn(user.cookie, boardId)).labelIds).toEqual([ux.id]);
  });

  it('rejects a Label from another Board with 400', async () => {
    const { user, boardId, cardId } = await setUp();
    const own = await addLabel(user.cookie, boardId, 'Bug');
    const other = await setUp();
    const foreign = await addLabel(other.user.cookie, other.boardId, 'Theirs');

    const res = await setLabels(user.cookie, cardId, [own.id, foreign.id]);

    expect(res.status).toBe(400);
    expect((await cardIn(user.cookie, boardId)).labelIds).toEqual([]);
  });

  it("hides a Card's Labels from Users who are not Board Members", async () => {
    const { cardId } = await setUp();
    const stranger = await signUp(app);

    const res = await setLabels(stranger.cookie, cardId, []);

    expect(res.status).toBe(404);
  });

  it('deleting a Label detaches it from every Card, which remain', async () => {
    const { user, boardId, cardId } = await setUp();
    const bug = await addLabel(user.cookie, boardId, 'Bug');
    const ux = await addLabel(user.cookie, boardId, 'UX');
    await setLabels(user.cookie, cardId, [bug.id, ux.id]);

    const del = await api()
      .delete(`/api/labels/${bug.id}`)
      .set('Cookie', user.cookie);

    expect(del.status).toBe(204);
    const board = await readBoard(user.cookie, boardId);
    expect(board.labels).toEqual([ux]);
    expect(board.columns.flatMap((c) => c.cards)).toEqual([
      expect.objectContaining({ id: cardId, labelIds: [ux.id] }),
    ]);
  });

  it('documents the Label endpoints in Swagger', async () => {
    const res = await api().get('/api/docs-json');

    expect(Object.keys(res.body.paths['/api/boards/{boardId}/labels'])).toEqual(
      ['post'],
    );
    expect(Object.keys(res.body.paths['/api/labels/{id}'])).toEqual(
      expect.arrayContaining(['patch', 'delete']),
    );
    expect(Object.keys(res.body.paths['/api/cards/{cardId}/labels'])).toEqual([
      'put',
    ]);
  });
});
