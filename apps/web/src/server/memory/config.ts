export type MemoryConfig = {
  segment: {
    maxTokens: number;
    idleGapMinutes: number;
  };
  shortMessage: {
    maxChars: number;
    maxWords: number;
    maxCharsWithFewWords: number;
  };
  tokens: {
    charsPerToken: number;
  };
  context: {
    totalBudgetTokens: number;
    recallMaxTokens: number;
    recentMaxTokens: number;
    recentTurns: number;
  };
  retrieval: {
    scope: 'chat' | 'user';
    autoRecallMinSimilarity: number;
    toolMinSimilarity: number;
    lexicalMatchMinSimilarity: number;
    rrfK: number;
    lexicalMinTermLength: number;
    lexicalMaxTerms: number;
    messageCandidates: number;
    segmentCandidates: number;
    autoRecallMaxSegments: number;
    toolMaxSegments: number;
    hnswEfSearch: number;
  };
  query: {
    previousTurnMaxChars: number;
    rewriter: { enabled: boolean };
  };
  processing: {
    maxAttempts: number;
    staleClaimMinutes: number;
    maxCharsPerMessage: number;
    minEmbedChars: number;
    embedMaxParallelCalls: number;
  };
  agent: {
    maxSteps: number;
  };
};

export const memoryConfig: MemoryConfig = {
  segment: {
    maxTokens: 1500,
    idleGapMinutes: 30,
  },
  shortMessage: {
    maxChars: 24,
    maxWords: 3,
    maxCharsWithFewWords: 40,
  },
  tokens: {
    charsPerToken: 4,
  },
  context: {
    totalBudgetTokens: 12000,
    recallMaxTokens: 3000,
    recentMaxTokens: 4000,
    recentTurns: 5,
  },
  retrieval: {
    scope: 'user',
    autoRecallMinSimilarity: 0.55,
    toolMinSimilarity: 0.3,
    lexicalMatchMinSimilarity: 0.35,
    rrfK: 60,
    lexicalMinTermLength: 4,
    lexicalMaxTerms: 12,
    messageCandidates: 16,
    segmentCandidates: 8,
    autoRecallMaxSegments: 2,
    toolMaxSegments: 4,
    hnswEfSearch: 80,
  },
  query: {
    previousTurnMaxChars: 600,
    rewriter: { enabled: false },
  },
  processing: {
    maxAttempts: 3,
    staleClaimMinutes: 10,
    maxCharsPerMessage: 2000,
    minEmbedChars: 40,
    embedMaxParallelCalls: 2,
  },
  agent: {
    maxSteps: 5,
  },
};
