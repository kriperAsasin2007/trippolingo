import 'server-only';
import { redirect } from 'next/navigation';
import { getSession } from '@/server/dal';
import { safeRedirectPath } from './auth-constants';

export type AuthSearchParams = Promise<{
  redirect?: string | string[];
  reason?: string | string[];
}>;

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export async function resolveAuthPage(searchParams: AuthSearchParams) {
  const params = await searchParams;
  const redirectTo = safeRedirectPath(first(params.redirect));
  const reason = first(params.reason);
  if (reason !== 'expired' && (await getSession())) redirect(redirectTo);
  return {
    redirectTo,
    notice:
      reason === 'expired'
        ? 'Your session has expired. Please sign in again.'
        : undefined,
  };
}
