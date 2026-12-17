import type { SummarizerInput } from '../../memory/process-segment';
import { formatWhen } from '../shared/prompts/format';
import { xmlBlock, xmlText } from '../shared/prompts/xml';

export const SUMMARIZER_SYSTEM_PROMPT = `<role>
You organise one part of a language-learning chat between a learner ("user") and a tutor ("assistant") into topic parts.
</role>

<input_format>
<transcript message_count="N">
  <message index role at>text</message>
  ...
</transcript>
</input_format>

<rules>
- Most transcripts are one part. Start a new part only where the topic clearly changes.
- Give each part the index of its first message. The first part starts at 0; each part runs until the next part starts.
- For each part write a short title and a summary that keeps who said what, when it happened, the learner's mistakes and the tutor's corrections.
- Write titles and summaries in the language the learner used to talk about the lesson; keep quoted target-language phrases as they were.
</rules>`;

export function renderSummarizerInput(messages: SummarizerInput): string {
  return xmlBlock(
    'transcript',
    messages.map((message) =>
      xmlText('message', message.text, {
        index: message.index,
        role: message.role,
        at: formatWhen(message.at),
      }),
    ),
    { message_count: messages.length },
  );
}
