'use client';

import type { useRouter } from 'next/navigation';
import type { ActionResult } from './action-result';
import { signOut } from './auth-client';

type Router = ReturnType<typeof useRouter>;

export async function handleAuthFailure<T>(
  result: ActionResult<T>,
  router: Router,
): Promise<boolean> {
  if (result.ok || result.code !== 'UNAUTHENTICATED') return false;
  await signOut().catch(() => undefined);
  router.replace('/sign-in?reason=expired');
  return true;
}
