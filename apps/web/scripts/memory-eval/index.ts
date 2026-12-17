import { cosineSimilarity } from 'ai';
import { parseEnv, serverEnvSchema } from '../../src/env/schema';
import { embedderFor } from '../../src/server/agents/shared/ai-runtime';
import { resolveModelsFrom } from '../../src/server/agents/shared/models/resolve';
import { memoryConfig } from '../../src/server/memory/config';
import { buildRecallQuery, lexicalTerms } from '../../src/server/memory/query';
import { fuseHits, passesGate } from '../../src/server/memory/retrieval';
import { isShortMessage } from '../../src/server/memory/tokens';
import type { RecallCandidate, SearchHit } from '../../src/server/memory/types';
import { QUERIES, SEGMENTS } from './fixture';

const THRESHOLDS = [0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7];

async function main() {
  const env = parseEnv(serverEnvSchema, process.env, 'server');
  const models = resolveModelsFrom(
    { chatProvider: null, embeddingProvider: null, keys: {} },
    env,
  );
  const embedder = embedderFor(models);
  console.log(`Embedding model: ${embedder.key}\n`);

  const segmentVectors = await embedder.many(
    SEGMENTS.map((segment) => `${segment.title}\n${segment.summary}`),
  );
  const messages = SEGMENTS.flatMap((segment) =>
    segment.messages
      .filter((message) => !isShortMessage(message.text, memoryConfig))
      .map((message, index) => ({
        id: `${segment.id}-${index}`,
        segmentId: segment.id,
        text: message.text,
      })),
  );
  const messageVectors = await embedder.many(messages.map((m) => m.text));
  const queryVectors = await embedder.many(
    QUERIES.map((query) =>
      buildRecallQuery(query.text, query.previous ?? [], memoryConfig),
    ),
  );

  const byVector =
    (vector: number[]) =>
    (items: { id?: string; segmentId: string; vector: number[] }[]) =>
      items
        .map((item): SearchHit => ({
          segmentId: item.segmentId,
          messageId: item.id,
          similarity: cosineSimilarity(vector, item.vector),
        }))
        .sort((a, b) => (b.similarity ?? 0) - (a.similarity ?? 0));
  const byText =
    (terms: string[]) =>
    (items: { id?: string; segmentId: string; text: string }[]) =>
      items
        .map((item) => ({
          hit: { segmentId: item.segmentId, messageId: item.id },
          matches: terms.filter((term) =>
            item.text.toLowerCase().includes(term),
          ).length,
        }))
        .filter((item) => item.matches > 0)
        .sort((a, b) => b.matches - a.matches)
        .map((item) => item.hit);

  const segmentItems = SEGMENTS.map((segment, si) => ({
    segmentId: segment.id,
    text: `${segment.title}\n${segment.summary}`,
    vector: segmentVectors[si] as number[],
  }));
  const messageItems = messages.map((message, mi) => ({
    ...message,
    vector: messageVectors[mi] as number[],
  }));

  const scored = QUERIES.map((query, qi) => {
    const vector = queryVectors[qi] as number[];
    const terms = lexicalTerms(query.text, memoryConfig);
    const fused = fuseHits(
      {
        messageVector: byVector(vector)(messageItems),
        segmentVector: byVector(vector)(segmentItems),
        messageText: byText(terms)(messageItems),
        segmentText: byText(terms)(segmentItems),
      },
      memoryConfig.retrieval.rrfK,
    );
    const candidates: RecallCandidate[] = fused.map((candidate) => ({
      ...candidate,
      similarity: Math.max(
        candidate.similarity,
        cosineSimilarity(
          vector,
          segmentItems.find((item) => item.segmentId === candidate.segmentId)
            ?.vector ?? vector.map(() => 0),
        ),
      ),
    }));
    return { query, candidates };
  });

  console.log('Per query (top fused candidates):');
  for (const { query, candidates } of scored) {
    const shown = candidates
      .slice(0, 3)
      .map(
        (c) =>
          `${c.segmentId} sim=${c.similarity.toFixed(3)}${c.lexicalMatch ? ' +kw' : ''}`,
      )
      .join('  ');
    console.log(
      `  [expect ${query.expect.join(',') || 'none'}] ${query.text}\n      ${shown}`,
    );
  }

  console.log('\nThreshold sweep (auto-recall, top 2):');
  console.log('  threshold  hit-rate  false-recalls  noise-queries-clean');
  for (const threshold of THRESHOLDS) {
    let hits = 0;
    let expected = 0;
    let falseRecalls = 0;
    let cleanNoise = 0;
    let noise = 0;
    for (const { query, candidates } of scored) {
      const picked = candidates
        .filter((candidate) =>
          passesGate(candidate, {
            minSimilarity: threshold,
            lexicalMatchMinSimilarity: Math.min(
              threshold,
              memoryConfig.retrieval.lexicalMatchMinSimilarity,
            ),
          }),
        )
        .slice(0, memoryConfig.retrieval.autoRecallMaxSegments)
        .map((candidate) => candidate.segmentId);
      if (query.expect.length === 0) {
        noise += 1;
        if (picked.length === 0) cleanNoise += 1;
      }
      for (const id of query.expect) {
        expected += 1;
        if (picked.includes(id)) hits += 1;
      }
      falseRecalls += picked.filter((id) => !query.expect.includes(id)).length;
    }
    const marker =
      threshold === memoryConfig.retrieval.autoRecallMinSimilarity
        ? '  ← current'
        : '';
    console.log(
      `  ${threshold.toFixed(2).padEnd(9)}  ${`${hits}/${expected}`.padEnd(8)}  ${String(falseRecalls).padEnd(13)}  ${cleanNoise}/${noise}${marker}`,
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
