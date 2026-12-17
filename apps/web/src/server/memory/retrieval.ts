import type {
  LoadedSegment,
  RecallCandidate,
  RecalledSegment,
  SearchHits,
  SearchLeg,
} from './types';

export type RecallGate = {
  minSimilarity: number;
  lexicalMatchMinSimilarity: number;
};

const LEXICAL_LEGS: SearchLeg[] = ['messageText', 'segmentText'];

export function fuseHits(hits: SearchHits, k: number): RecallCandidate[] {
  const bySegment = new Map<string, RecallCandidate>();

  for (const [leg, legHits] of Object.entries(hits) as [
    SearchLeg,
    SearchHits[SearchLeg],
  ][]) {
    const seen = new Set<string>();
    legHits.forEach((hit, index) => {
      const candidate = bySegment.get(hit.segmentId) ?? {
        segmentId: hit.segmentId,
        score: 0,
        similarity: 0,
        lexicalMatch: false,
        matchedMessageIds: [],
      };
      bySegment.set(hit.segmentId, candidate);
      if (!seen.has(hit.segmentId)) {
        seen.add(hit.segmentId);
        candidate.score += 1 / (k + index + 1);
      }
      candidate.similarity = Math.max(
        candidate.similarity,
        hit.similarity ?? 0,
      );
      if (LEXICAL_LEGS.includes(leg)) candidate.lexicalMatch = true;
      if (
        hit.messageId &&
        !candidate.matchedMessageIds.includes(hit.messageId)
      ) {
        candidate.matchedMessageIds.push(hit.messageId);
      }
    });
  }

  return [...bySegment.values()].sort((a, b) => b.score - a.score);
}

export function passesGate(
  candidate: RecallCandidate,
  gate: RecallGate,
): boolean {
  return (
    candidate.similarity >= gate.minSimilarity ||
    (candidate.lexicalMatch &&
      candidate.similarity >= gate.lexicalMatchMinSimilarity)
  );
}

export function fitRecallToBudget(
  candidates: RecallCandidate[],
  segments: Map<string, LoadedSegment>,
  budgetTokens: number,
  maxSegments: number,
  summaryTokens: (text: string) => number,
): RecalledSegment[] {
  const picked: RecalledSegment[] = [];
  let remaining = budgetTokens;

  for (const candidate of candidates) {
    if (picked.length >= maxSegments) break;
    const segment = segments.get(candidate.segmentId);
    if (!segment || segment.messages.length === 0) continue;

    const fullTokens = segment.messages.reduce(
      (sum, message) => sum + message.tokenCount,
      0,
    );
    if (fullTokens <= remaining) {
      picked.push({
        segmentId: segment.id,
        chatId: segment.chatId,
        title: segment.title,
        startedAt: segment.startedAt,
        score: candidate.score,
        mode: 'messages',
        summary: segment.summary,
        messages: segment.messages,
        tokenCount: fullTokens,
      });
      remaining -= fullTokens;
      continue;
    }

    const summaryCost = segment.summary ? summaryTokens(segment.summary) : 0;
    if (summaryCost > remaining) continue;
    let used = summaryCost;
    const matched = new Set(candidate.matchedMessageIds);
    const messages = segment.messages.filter((message) => {
      if (!matched.has(message.id)) return false;
      if (used + message.tokenCount > remaining) return false;
      used += message.tokenCount;
      return true;
    });
    if (!segment.summary && messages.length === 0) continue;
    picked.push({
      segmentId: segment.id,
      chatId: segment.chatId,
      title: segment.title,
      startedAt: segment.startedAt,
      score: candidate.score,
      mode: 'summary',
      summary: segment.summary,
      messages,
      tokenCount: used,
    });
    remaining -= used;
  }

  return picked;
}
