import { getSessionCookie } from 'better-auth/cookies';
import { NextResponse, type NextRequest } from 'next/server';
import {
  AUTH_COOKIE_PREFIX,
  PUBLIC_API_PREFIXES,
  PUBLIC_PAGE_PATHS,
} from '@/lib/auth-constants';

const matchesPrefix = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSessionCookie = Boolean(
    getSessionCookie(request, { cookiePrefix: AUTH_COOKIE_PREFIX }),
  );

  if (pathname.startsWith('/api/')) {
    const isPublic = PUBLIC_API_PREFIXES.some((prefix) =>
      matchesPrefix(pathname, prefix),
    );
    if (!isPublic && !hasSessionCookie) {
      return NextResponse.json(
        {
          ok: false,
          code: 'UNAUTHENTICATED',
          message: 'Authentication required.',
        },
        { status: 401 },
      );
    }
    return NextResponse.next();
  }

  const isPublicPage = PUBLIC_PAGE_PATHS.some((path) =>
    matchesPrefix(pathname, path),
  );
  if (!isPublicPage && !hasSessionCookie) {
    const url = request.nextUrl.clone();
    url.pathname = '/sign-in';
    url.search = new URLSearchParams({
      redirect: `${pathname}${search}`,
    }).toString();
    return NextResponse.redirect(url);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', `${pathname}${search}`);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$).*)',
  ],
};
