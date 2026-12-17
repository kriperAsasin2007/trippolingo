import type { MemoryConfig } from './config';

const WIDE_CHAR =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}]/u;

export function estimateTokens(
  text: string,
  config: Pick<MemoryConfig, 'tokens'>,
): number {
  if (!text) return 0;
  let wide = 0;
  let narrow = 0;
  for (const char of text) {
    if (WIDE_CHAR.test(char)) wide += 1;
    else narrow += 1;
  }
  return Math.ceil(wide + narrow / config.tokens.charsPerToken);
}

export function countGraphemes(text: string): number {
  let count = 0;
  for (const _ of new Intl.Segmenter(undefined, {
    granularity: 'grapheme',
  }).segment(text))
    count += 1;
  return count;
}

export function isShortMessage(
  text: string,
  config: Pick<MemoryConfig, 'shortMessage'>,
): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  const chars = countGraphemes(trimmed);
  if (chars <= config.shortMessage.maxChars) return true;
  const words = trimmed.split(/\s+/u).length;
  return (
    words <= config.shortMessage.maxWords &&
    chars <= config.shortMessage.maxCharsWithFewWords
  );
}
