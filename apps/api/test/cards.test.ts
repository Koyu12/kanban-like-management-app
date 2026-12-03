import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { signUp } from './auth-helper';

type Card = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  assigneeId: string | null;
};

describe('cards', () => {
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

  /** A fresh User with one Board and one Column. */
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
    return {
      user,
      boardId: board.body.id as string,
      columnId: column.body.id as string,
    };
  }

  async function addCard(cookie: string, columnId: string, title: string) {
    const res = await api()
      .post(`/api/columns/${columnId}/cards`)
      .set('Cookie', cookie)
      .send({ title });
    expect(res.status).toBe(201);
    return res.body as Card;
  }

  async function cardsIn(cookie: string, boardId: string) {
    const res = await api().get(`/api/boards/${boardId}`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    return (res.body as { columns: { cards: Card[] }[] }).columns.flatMap(
      (c) => c.cards,
    );
  }

  it('adds each Card at the bottom of its Column', async () => {
    const { user, boardId, columnId } = await setUp();

    const first = await addCard(user.cookie, columnId, '  Write spec  ');
    await addCard(user.cookie, columnId, 'Build it');
    await addCard(user.cookie, columnId, 'Ship it');

    expect(first).toEqual({
      id: expect.any(String),
      title: 'Write spec',
      description: null,
      dueDate: null,
      labelIds: [],
      assigneeId: null,
    });
    expect((await cardsIn(user.cookie, boardId)).map((c) => c.title)).toEqual([
      'Write spec',
      'Build it',
      'Ship it',
    ]);
  });

  it('Edits title, description and due date, and the Board shows them', async () => {
    const { user, boardId, columnId } = await setUp();
    const card = await addCard(user.cookie, columnId, 'Draft');

    const res = await api()
      .patch(`/api/cards/${card.id}`)
      .set('Cookie', user.cookie)
      .send({
        title: 'Final',
        description: 'All of it',
        dueDate: '2027-01-31',
      });

    const edited = {
      id: card.id,
      title: 'Final',
      description: 'All of it',
      dueDate: '2027-01-31',
      labelIds: [],
      assigneeId: null,
    };
    expect(res.status).toBe(200);
    expect(res.body).toEqual(edited);
    expect(await cardsIn(user.cookie, boardId)).toEqual([edited]);
  });

  it('keeps fields left out of an Edit, and clears description and due date', async () => {
    const { user, boardId, columnId } = await setUp();
    const card = await addCard(user.cookie, columnId, 'Keep me');
    await api()
      .patch(`/api/cards/${card.id}`)
      .set('Cookie', user.cookie)
      .send({ description: 'Notes', dueDate: '2027-02-01' });

    const res = await api()
      .patch(`/api/cards/${card.id}`)
      .set('Cookie', user.cookie)
      .send({ description: '', dueDate: null });

    expect(res.status).toBe(200);
    expect(await cardsIn(user.cookie, boardId)).toEqual([
      {
        id: card.id,
        title: 'Keep me',
        description: null,
        dueDate: null,
        labelIds: [],
        assigneeId: null,
      },
    ]);
  });

  it('rejects an empty title, a too-long description and a bad date with field errors', async () => {
    const { user, columnId } = await setUp();
    const card = await addCard(user.cookie, columnId, 'Valid');

    const add = await api()
      .post(`/api/columns/${columnId}/cards`)
      .set('Cookie', user.cookie)
      .send({ title: '  ' });
    const edit = await api()
      .patch(`/api/cards/${card.id}`)
      .set('Cookie', user.cookie)
      .send({ description: 'x'.repeat(5001), dueDate: 'tomorrow' });

    expect(add.status).toBe(400);
    expect(add.body.errors[0]).toMatchObject({
      path: ['title'],
      message: 'Card title is required',
    });
    expect(edit.status).toBe(400);
    expect(edit.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: ['description'],
          message: 'Description must be at most 5000 characters',
        }),
        expect.objectContaining({ path: ['dueDate'] }),
      ]),
    );
  });

  it('deletes a Card', async () => {
    const { user, boardId, columnId } = await setUp();
    const doomed = await addCard(user.cookie, columnId, 'Doomed');
    await addCard(user.cookie, columnId, 'Kept');

    const res = await api()
      .delete(`/api/cards/${doomed.id}`)
      .set('Cookie', user.cookie);

    expect(res.status).toBe(204);
    expect((await cardsIn(user.cookie, boardId)).map((c) => c.title)).toEqual([
      'Kept',
    ]);
  });

  it('answers 404 to a non-Board-Member on every Card endpoint', async () => {
    const { user, boardId, columnId } = await setUp();
    const stranger = await signUp(app);
    const card = await addCard(user.cookie, columnId, 'Mine');

    const add = await api()
      .post(`/api/columns/${columnId}/cards`)
      .set('Cookie', stranger.cookie)
      .send({ title: 'Intruder' });
    const edit = await api()
      .patch(`/api/cards/${card.id}`)
      .set('Cookie', stranger.cookie)
      .send({ title: 'Hijacked' });
    const remove = await api()
      .delete(`/api/cards/${card.id}`)
      .set('Cookie', stranger.cookie);

    expect([add.status, edit.status, remove.status]).toEqual([404, 404, 404]);
    expect(await cardsIn(user.cookie, boardId)).toEqual([card]);
  });

  it('answers 404 for an unknown Column or Card', async () => {
    const user = await signUp(app);

    const add = await api()
      .post('/api/columns/no-such-column/cards')
      .set('Cookie', user.cookie)
      .send({ title: 'Ghost' });
    const edit = await api()
      .patch('/api/cards/no-such-card')
      .set('Cookie', user.cookie)
      .send({ title: 'Ghost' });

    expect([add.status, edit.status]).toEqual([404, 404]);
  });

  it('needs a session', async () => {
    const res = await api()
      .post('/api/columns/any/cards')
      .send({ title: 'Anon' });

    expect(res.status).toBe(401);
  });

  it('documents the Card endpoints in Swagger', async () => {
    const res = await api().get('/api/docs-json');

    expect(
      Object.keys(res.body.paths['/api/columns/{columnId}/cards']),
    ).toEqual(['post']);
    expect(Object.keys(res.body.paths['/api/cards/{id}'])).toEqual(
      expect.arrayContaining(['patch', 'delete']),
    );
    expect(Object.keys(res.body.paths['/api/cards/{id}/move'])).toEqual([
      'post',
    ]);
  });
});
