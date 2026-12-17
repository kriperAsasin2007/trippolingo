import { describe, expect, test } from 'bun:test';
import { segmentSplitSchema } from './schema';

const part = (startIndex: number) => ({
  startIndex,
  title: 'Title',
  summary: 'Summary',
});

describe('segmentSplitSchema', () => {
  const schema = segmentSplitSchema(6);

  test('accepts one part or increasing split points', () => {
    expect(schema.safeParse({ parts: [part(0)] }).success).toBe(true);
    expect(schema.safeParse({ parts: [part(0), part(3)] }).success).toBe(true);
  });

  test.each([
    ['not starting at 0', [part(1)]],
    ['out of order', [part(0), part(4), part(2)]],
    ['repeated start', [part(0), part(0)]],
    ['past the last message', [part(0), part(6)]],
    ['empty', []],
  ])('rejects parts %s', (_, parts) => {
    expect(schema.safeParse({ parts }).success).toBe(false);
  });
});
