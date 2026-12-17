import { NextResponse } from 'next/server';
import { chatRequestSchema } from '@/lib/chat/message';
import { defaultResolveModels, handleChatTurn } from '@/server/chat/turn';
import { authedRoute } from '@/server/dal';
import { createRequestJobs, runJobsAfterResponse } from '@/server/jobs';

export const maxDuration = 120;

export const POST = authedRoute(async (request, { userId }) => {
  const body = await request.json().catch(() => null);
  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        code: 'INVALID',
        message: parsed.error.issues.map((issue) => issue.message).join('; '),
      },
      { status: 400 },
    );
  }
  return handleChatTurn(userId, parsed.data, {
    resolveModels: defaultResolveModels,
    jobs: createRequestJobs(),
    runAfter: runJobsAfterResponse,
  });
});
