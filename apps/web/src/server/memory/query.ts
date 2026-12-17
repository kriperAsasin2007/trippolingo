import type { MemoryConfig } from './config';
import type { StoredMessage } from './types';

export type QueryRewriter = (input: {
  query: string;
  newMessage: string;
}) => Promise<string>;

function clip(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max)}…`;
}

export function buildRecallQuery(
  newMessage: string,
  previousTurn: Pick<StoredMessage, 'role' | 'text'>[],
  config: Pick<MemoryConfig, 'query'>,
): string {
  const max = config.query.previousTurnMaxChars;
  const previous = previousTurn
    .filter((message) => message.text.trim())
    .map((message) => `${message.role}: ${clip(message.text.trim(), max)}`);
  return [...previous, `user: ${newMessage.trim()}`].join('\n');
}

export async function buildQueryWithOptionalRewrite(
  newMessage: string,
  previousTurn: Pick<StoredMessage, 'role' | 'text'>[],
  config: Pick<MemoryConfig, 'query'>,
  rewriter?: QueryRewriter,
): Promise<string> {
  const query = buildRecallQuery(newMessage, previousTurn, config);
  if (!config.query.rewriter.enabled || !rewriter) return query;
  try {
    const rewritten = (await rewriter({ query, newMessage })).trim();
    return rewritten || query;
  } catch {
    return query;
  }
}

export function lexicalTerms(
  text: string,
  config: Pick<MemoryConfig, 'retrieval'>,
): string[] {
  const { lexicalMinTermLength, lexicalMaxTerms } = config.retrieval;
  const terms = text
    .toLowerCase()
    .normalize('NFKC')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((term) => [...term].length >= lexicalMinTermLength);
  return [...new Set(terms)].slice(0, lexicalMaxTerms);
}
