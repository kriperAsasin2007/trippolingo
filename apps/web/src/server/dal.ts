import 'server-only';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import { cache } from 'react';
import type { z } from 'zod';
import { fail, type ActionResult } from '@/lib/action-result';
import { safeRedirectPath } from '@/lib/auth-constants';
import { auth, type AuthSession } from './auth';

export const getSession = cache(async (): Promise<AuthSession | null> => {
  return auth.api.getSession({ headers: await headers() });
});

export async function requirePageSession(path?: string): Promise<AuthSession> {
  const session = await getSession();
  if (session) return session;
  const current = safeRedirectPath(path ?? (await headers()).get('x-pathname'));
  const params = new URLSearchParams({ reason: 'expired', redirect: current });
  redirect(`/sign-in?${params.toString()}`);
}

export type AuthedContext = {
  userId: string;
  session: AuthSession;
};

export function authedAction<S extends z.ZodType, T>(
  schema: S,
  fn: (input: z.infer<S>, ctx: AuthedContext) => Promise<ActionResult<T>>,
) {
  return async (input: z.input<S>): Promise<ActionResult<T>> => {
    const session = await getSession();
    if (!session) return fail('UNAUTHENTICATED', 'Your session has expired.');
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      return fail(
        'INVALID',
        parsed.error.issues.map((issue) => issue.message).join('; '),
      );
    }
    return fn(parsed.data, { userId: session.user.id, session });
  };
}

type RouteContext<P> = { params: Promise<P> };

export function authedRoute<P = Record<string, string | string[]>>(
  handler: (
    request: Request,
    ctx: AuthedContext & RouteContext<P>,
  ) => Response | Promise<Response>,
) {
  return async (
    request: Request,
    routeCtx: RouteContext<P>,
  ): Promise<Response> => {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) {
      return NextResponse.json(
        {
          ok: false,
          code: 'UNAUTHENTICATED',
          message: 'Authentication required.',
        },
        { status: 401 },
      );
    }
    return handler(request, { ...routeCtx, userId: session.user.id, session });
  };
}
