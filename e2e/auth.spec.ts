import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('a visitor signs up, stays signed in, signs out and signs back in', async ({
  page,
}) => {
  const apiCalls: string[] = [];
  page.on('request', (req) => apiCalls.push(req.url()));
  const email = `e2e-${randomUUID()}@example.com`;
  const password = 'correct horse battery staple';

  // Signed out: app pages redirect to sign-in.
  await page.goto('/');
  await expect(page).toHaveURL(/\/sign-in\?next=%2F$/);

  await page.getByRole('link', { name: 'Sign up' }).click();
  await page.getByLabel('Name').fill('E2E User');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign up' }).click();

  await expect(page.getByTestId('current-user')).toHaveText(
    `Signed in as ${email}`,
  );
  await expect(page.getByTestId('health')).toHaveText('API ok, database up');

  // The session survives a reload.
  await page.reload();
  await expect(page.getByTestId('current-user')).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/sign-in/);

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('wrong password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Invalid email or password')).toBeVisible();

  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTestId('current-user')).toBeVisible();

  // The browser only ever talks to the web origin, never the API port.
  expect(apiCalls.some((url) => url.includes(':4000'))).toBe(false);
});
