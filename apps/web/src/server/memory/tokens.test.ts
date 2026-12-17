import { describe, expect, test } from 'bun:test';
import { buildRecallQuery } from './query';
import { estimateTokens, isShortMessage } from './tokens';
import { testConfig } from './test-helpers';

const config = testConfig();

describe('isShortMessage', () => {
  test.each([
    'yes',
    'ok',
    'thanks!',
    'grazie mille',
    'sì',
    'дякую',
    'はい',
    'B',
    'ho mangiato',
    'Ich habe es verstanden',
    '👍',
  ])('%p is short', (text) => {
    expect(isShortMessage(text, config)).toBe(true);
  });

  test.each([
    'Can you explain when to use the passato prossimo instead of the imperfetto?',
    'Ieri sono andato al mercato e ho comprato delle mele',
    'Поясни, будь ласка, різницю між ser та estar',
  ])('%p is substantive', (text) => {
    expect(isShortMessage(text, config)).toBe(false);
  });
});

describe('estimateTokens', () => {
  test('counts CJK characters as one token each', () => {
    expect(estimateTokens('日本語を勉強します', config)).toBe(9);
    expect(estimateTokens('abcdefgh', config)).toBe(2);
    expect(estimateTokens('', config)).toBe(0);
  });
});

describe('buildRecallQuery', () => {
  test('includes the previous turn and clips long text', () => {
    const query = buildRecallQuery(
      'E il congiuntivo?',
      [
        { role: 'user', text: 'Spiegami il condizionale' },
        { role: 'assistant', text: 'a'.repeat(2000) },
      ],
      config,
    );
    const lines = query.split('\n');
    expect(lines[0]).toBe('user: Spiegami il condizionale');
    expect(lines[1]?.length).toBeLessThan(700);
    expect(lines.at(-1)).toBe('user: E il congiuntivo?');
  });
});
