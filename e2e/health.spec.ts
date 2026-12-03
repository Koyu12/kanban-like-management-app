import { expect, test } from '@playwright/test';

test('home page shows the API health through the same-origin proxy', async ({
  page,
}) => {
  const apiCalls: string[] = [];
  page.on('request', (req) => apiCalls.push(req.url()));

  await page.goto('/');

  await expect(page.getByTestId('health')).toHaveText('API ok, database up');
  // The browser only ever talks to the web origin, never the API port.
  expect(apiCalls.some((url) => url.includes(':4000'))).toBe(false);
});
