import { describe, expect, test } from 'bun:test';
import { message } from '../../../memory/test-helpers';
import { renderSummarizerInput } from '../../segment-summarizer/prompts';
import { buildTutorPrompt } from './build';
import { renderTutorInput } from './input';
import { renderTutorSystemPrompt } from './system';
import { memoryConfig } from '../../../memory/config';

const now = new Date(Date.UTC(2026, 11, 14, 9, 30));
const earlier = new Date(Date.UTC(2026, 11, 10, 18, 5));

describe('tutor input template', () => {
  test('renders only the message when there is no memory', () => {
    expect(
      renderTutorInput({
        message: 'Ciao! Come si dice "tram" in italiano?',
        now,
        currentChatId: 'chat-1',
        recalled: [],
      }),
    ).toBe(`<context>
<now>2026-12-14 09:30 UTC</now>
</context>
<message>Ciao! Come si dice &quot;tram&quot; in italiano?</message>`);
  });

  test('renders recalled memory in a fixed section', () => {
    expect(
      renderTutorInput({
        message: 'Ripassiamo il passato prossimo',
        now,
        currentChatId: 'chat-1',
        recalled: [
          {
            segmentId: 'seg-9',
            chatId: 'chat-2',
            title: 'Passato prossimo',
            startedAt: earlier,
            score: 0.7,
            mode: 'summary',
            summary: 'The learner wrote "ho andato"; the tutor corrected it.',
            messages: [
              message({
                role: 'user',
                text: 'Ieri ho andato <al> cinema',
                createdAt: earlier,
              }),
            ],
            tokenCount: 40,
          },
        ],
      }),
    ).toBe(`<context>
<now>2026-12-14 09:30 UTC</now>
<recalled_memory>
<segment id="seg-9" chat="another chat" started_at="2026-12-10 18:05 UTC" title="Passato prossimo">
<summary>The learner wrote &quot;ho andato&quot;; the tutor corrected it.</summary>
<message role="user" at="2026-12-10 18:05 UTC">Ieri ho andato &lt;al&gt; cinema</message>
</segment>
</recalled_memory>
</context>
<message>Ripassiamo il passato prossimo</message>`);
  });
});

describe('tutor system template', () => {
  test('names both languages and documents the input format', () => {
    const system = renderTutorSystemPrompt({
      nativeLanguage: 'en',
      targetLanguage: 'it',
    });
    expect(system).toContain('friendly Italiano tutor');
    expect(system).toContain('native language is English');
    expect(system).toContain('<input_format>');
    expect(system).not.toContain('2026');
  });
});

describe('buildTutorPrompt', () => {
  test('history stays as plain messages and the new turn is the template', () => {
    const prompt = buildTutorPrompt({
      nativeLanguage: 'en',
      targetLanguage: 'it',
      now,
      message: 'E il congiuntivo?',
      currentChatId: 'chat-1',
      recent: [
        message({ role: 'assistant', text: 'orphan reply' }),
        message({ role: 'user', text: 'Spiegami il condizionale' }),
        message({ role: 'assistant', text: 'Il condizionale si usa…' }),
      ],
      recalled: [],
      countTokens: (text) => Math.ceil(text.length / 4),
      config: memoryConfig,
    });
    expect(prompt.messages).toEqual([
      { role: 'user', content: 'Spiegami il condizionale' },
      { role: 'assistant', content: 'Il condizionale si usa…' },
      {
        role: 'user',
        content: `<context>
<now>2026-12-14 09:30 UTC</now>
</context>
<message>E il congiuntivo?</message>`,
      },
    ]);
  });
});

describe('summarizer input template', () => {
  test('numbers every message', () => {
    expect(
      renderSummarizerInput([
        { index: 0, role: 'user', at: earlier, text: 'Vorrei un caffè' },
        { index: 1, role: 'assistant', at: earlier, text: 'Ecco!' },
      ]),
    ).toBe(`<transcript message_count="2">
<message index="0" role="user" at="2026-12-10 18:05 UTC">Vorrei un caffè</message>
<message index="1" role="assistant" at="2026-12-10 18:05 UTC">Ecco!</message>
</transcript>`);
  });
});
