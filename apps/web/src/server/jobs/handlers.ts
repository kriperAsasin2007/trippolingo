import 'server-only';
import { serverEnv } from '../../env/server';
import { embedderFor, memoryAiFor } from '../agents/shared/ai-runtime';
import { resolveModels } from '../agents/shared/models/resolve';
import { db } from '../db';
import { memoryConfig } from '../memory/config';
import { processSegment } from '../memory/process-segment';
import { segmentChat } from '../memory/segment-chat';
import { reindexUserEmbeddings } from '../memory/reindex';
import type { JobHandlers } from './types';

export const jobHandlers: JobHandlers = {
  'chat.segment': async (payload, { jobs }) => {
    const closed = await segmentChat({ db, config: memoryConfig }, payload);
    for (const segmentId of closed) {
      await jobs.enqueue('segment.process', { segmentId });
    }
  },
  'segment.process': async ({ segmentId }) => {
    await processSegment(
      {
        db,
        config: memoryConfig,
        ai: async (userId) =>
          memoryAiFor(await resolveModels({ db, env: serverEnv }, userId)),
      },
      segmentId,
    );
  },
  'embeddings.reindex': async ({ userId }) => {
    const models = await resolveModels({ db, env: serverEnv }, userId);
    const embedder = embedderFor(models);
    await reindexUserEmbeddings(
      {
        db,
        embedMany: embedder.many,
        embeddingModel: embedder.key,
        config: memoryConfig,
      },
      userId,
    );
  },
};
