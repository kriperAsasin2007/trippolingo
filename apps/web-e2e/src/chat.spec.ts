import { expect, test, type Page } from '@playwright/test';

async function openNewChat(page: Page) {
  await page.getByRole('link', { name: 'New chat', exact: true }).click();
  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.locator('[data-role="user"]')).toHaveCount(0);
}

async function startChat(page: Page, text: string) {
  await openNewChat(page);
  await send(page, text);
  await expect(page).toHaveURL(/\/chat\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { name: text })).toBeVisible();
  await expect(
    page.locator('[data-role="user"]').filter({ hasText: text }),
  ).toBeVisible();
  await expect(page.locator('[data-role="assistant"]')).toContainText(
    'Mock tutor',
  );
  return page.url();
}

async function send(page: Page, text: string) {
  const box = page.getByRole('textbox', { name: 'Message' });
  await box.fill(text);
  await box.press('Enter');
  await expect(
    page.locator('[data-role="user"]').filter({ hasText: text }),
  ).toBeVisible();
  const reply = page
    .locator('[data-role="assistant"]')
    .filter({ hasText: text.slice(0, 40) });
  await expect(reply).toContainText('Mock tutor');
  await expect(
    page.getByRole('button', { name: 'Send message' }),
  ).toBeVisible();
}

test('chats stream, switch and survive a reload', async ({ page }) => {
  await page.goto('/chat');
  const chats = page.getByRole('navigation', { name: 'Chats' });

  const firstText = 'Vorrei imparare il passato prossimo, per favore.';
  const firstUrl = await startChat(page, firstText);
  await expect(chats.getByRole('link', { name: firstText })).toBeVisible();

  const secondText = 'Parliamo dei treni regionali in Toscana.';
  const secondUrl = await startChat(page, secondText);
  expect(secondUrl).not.toBe(firstUrl);
  await expect(page.locator('[data-role="user"]')).toHaveCount(1);

  await chats.getByRole('link', { name: firstText }).click();
  await expect(page).toHaveURL(firstUrl);
  await expect(
    page.locator('[data-role="user"]').filter({ hasText: firstText }),
  ).toBeVisible();
  await expect(
    page.locator('[data-role="user"]').filter({ hasText: secondText }),
  ).toHaveCount(0);

  await page.reload();
  await expect(
    page.locator('[data-role="user"]').filter({ hasText: firstText }),
  ).toBeVisible();
  await expect(page.locator('[data-role="assistant"]')).toContainText(
    'Mock tutor',
  );
});

test('New chat only opens a draft until the first message is sent', async ({
  page,
}) => {
  await page.goto('/chat');
  const chats = page.getByRole('navigation', { name: 'Chats' });
  const untitled = chats.getByRole('link', { name: 'New chat', exact: true });

  for (let i = 0; i < 4; i += 1) await openNewChat(page);
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Message' })).toBeVisible();
  await expect(untitled).toHaveCount(0);

  const text = 'Un messaggio per creare la chat.';
  await startChat(page, text);
  await expect(chats.getByRole('link', { name: text })).toHaveCount(1);
  await expect(untitled).toHaveCount(0);
});
