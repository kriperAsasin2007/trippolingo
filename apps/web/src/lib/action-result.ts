export type ActionErrorCode = 'UNAUTHENTICATED' | 'FORBIDDEN' | 'INVALID';

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: ActionErrorCode; message?: string };

export const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data });

export const fail = (
  code: ActionErrorCode,
  message?: string,
): ActionResult<never> => ({
  ok: false,
  code,
  message,
});
