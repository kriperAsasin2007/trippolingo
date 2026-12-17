import { expect, test as setup } from '@playwright/test';
const AUTH_FILE = 'playwright/.auth/user.json';

setup('sign up a fresh e2e learner', async ({ request, baseURL }) => {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@trippolingo.test`;
  const response = await request.post('/api/auth/sign-up/email', {
    data: {
      name: 'E2E Learner',
      email,
      password: `e2e-${crypto.randomUUID()}`,
    },
    headers: { Origin: baseURL ?? 'http://localhost:3000' },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  await request.storageState({ path: AUTH_FILE });
});
