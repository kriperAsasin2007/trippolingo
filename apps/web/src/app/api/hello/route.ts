import { NextResponse } from 'next/server';
import { authedRoute } from '@/server/dal';

export const GET = authedRoute(async (_request, { session }) => {
  return NextResponse.json({ message: `Hello, ${session.user.name}!` });
});
