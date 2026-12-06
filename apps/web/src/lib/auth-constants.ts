export const APP_NAME = 'Trippolingo';
export const AUTH_COOKIE_PREFIX = 'trippolingo';

export const PUBLIC_PAGE_PATHS = ['/sign-in', '/sign-up'] as const;
export const PUBLIC_API_PREFIXES = ['/api/auth'] as const;

export function safeRedirectPath(
  value: string | null | undefined,
  fallback = '/',
) {
  if (
    !value ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.startsWith('/\\')
  ) {
    return fallback;
  }
  return value;
}
