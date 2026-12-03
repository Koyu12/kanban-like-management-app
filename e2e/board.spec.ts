import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('a User builds a Board, Moves a Card and a Column, and both stay there', async ({
  page,
}) => {
  await page.goto('/sign-up');
  await page.getByLabel('Name').fill('E2E User');
  await page.getByLabel('Email').fill(`e2e-${randomUUID()}@example.com`);
  await page.getByLabel('Password').fill('correct horse battery staple');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page.getByTestId('current-user')).toBeVisible();

  await page.getByLabel('Board name').fill('Launch');
  await page.getByRole('button', { name: 'Create Board' }).click();
  await page.getByRole('link', { name: 'Launch' }).click();
  await expect(page.getByRole('heading', { name: 'Launch' })).toBeVisible();

  for (const name of ['To do', 'Done']) {
    await page.getByLabel('Column name').fill(name);
    await page.getByRole('button', { name: 'Add Column' }).click();
    await expect(page.getByRole('region', { name })).toBeVisible();
  }
  const todo = page.getByRole('region', { name: 'To do' });
  const done = page.getByRole('region', { name: 'Done' });

  await todo.getByLabel('Card title').fill('Write release notes');
  await todo.getByRole('button', { name: 'Add Card' }).click();
  const card = todo
    .getByTestId('card')
    .filter({ hasText: 'Write release notes' });
  await expect(card).toBeVisible();

  // Drag in small steps: dnd-kit starts a drag only after the pointer travels.
  const from = (await card.boundingBox())!;
  const to = (await done.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + 40, { steps: 20 });
  await page.mouse.up();

  await expect(done.getByTestId('card')).toHaveText(['Write release notes']);
  await expect(todo.getByTestId('card')).toHaveCount(0);

  await page.reload();
  await expect(done.getByTestId('card')).toHaveText(['Write release notes']);
  await expect(todo.getByTestId('card')).toHaveCount(0);

  // Move "Done" before "To do" by keyboard: Space, arrow, Space.
  const columnNames = page.getByTestId('column').getByRole('heading');
  await page.getByRole('button', { name: 'Move Done' }).focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Space');
  await expect(columnNames).toHaveText(['Done', 'To do']);

  await page.reload();
  await expect(columnNames).toHaveText(['Done', 'To do']);
});
