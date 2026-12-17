import type { MemoryConfig } from './config';
import { lexicalTerms } from './query';
import { fitRecallToBudget, fuseHits, passesGate } from './retrieval';
import {
  loadSegments,
  searchMessagesByText,
  searchMessagesByVector,
  searchSegmentsByText,
  searchSegmentsByVector,
  type MemoryDb,
  type SearchScope,
} from './store';
import { estimateTokens } from './tokens';
import type { RecallCandidate, RecalledSegment } from './types';

export type RecallRequest = {
  userId: string;
  chatId: string;
  query: string;
  keywords?: string;
  embed: (value: string) => Promise<number[]>;
  embeddingModel: string;
  mode: 'auto' | 'tool';
  segmentId?: string;
  excludeSegmentIds?: string[];
  budgetTokens?: number;
};

export type RecallResult = {
  segments: RecalledSegment[];
  candidates: RecallCandidate[];
};

export async function recall(
  db: MemoryDb,
  config: Pick<MemoryConfig, 'retrieval' | 'context' | 'tokens'>,
  request: RecallRequest,
): Promise<RecallResult> {
  const { retrieval } = config;
  const isAuto = request.mode === 'auto';
  const embedding = await request.embed(request.query);
  const terms = lexicalTerms(request.keywords ?? request.query, config);
  const scope: SearchScope = {
    userId: request.userId,
    chatId:
      !request.segmentId && retrieval.scope === 'chat'
        ? request.chatId
        : undefined,
    segmentId: request.segmentId,
    excludeSegmentIds: request.excludeSegmentIds ?? [],
    embeddingModel: request.embeddingModel,
    efSearch: retrieval.hnswEfSearch,
  };

  const [messageVector, segmentVector, messageText, segmentText] =
    await Promise.all([
      searchMessagesByVector(db, scope, embedding, retrieval.messageCandidates),
      searchSegmentsByVector(db, scope, embedding, retrieval.segmentCandidates),
      searchMessagesByText(
        db,
        scope,
        terms,
        embedding,
        retrieval.messageCandidates,
      ),
      searchSegmentsByText(
        db,
        scope,
        terms,
        embedding,
        retrieval.segmentCandidates,
      ),
    ]);
  const candidates = fuseHits(
    { messageVector, segmentVector, messageText, segmentText },
    retrieval.rrfK,
  ).filter((candidate) =>
    passesGate(candidate, {
      minSimilarity: isAuto
        ? retrieval.autoRecallMinSimilarity
        : retrieval.toolMinSimilarity,
      lexicalMatchMinSimilarity: retrieval.lexicalMatchMinSimilarity,
    }),
  );

  const maxSegments = isAuto
    ? retrieval.autoRecallMaxSegments
    : retrieval.toolMaxSegments;
  const top = candidates.slice(0, maxSegments * 2);
  const loaded = await loadSegments(
    db,
    request.userId,
    top.map((candidate) => candidate.segmentId),
  );
  const segments = fitRecallToBudget(
    top,
    loaded,
    request.budgetTokens ?? config.context.recallMaxTokens,
    maxSegments,
    (text) => estimateTokens(text, config),
  );
  return { segments, candidates };
}
