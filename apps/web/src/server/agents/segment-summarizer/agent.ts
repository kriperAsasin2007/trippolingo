import { generateText, Output, type LanguageModel } from 'ai';
import type {
  SummarizedPart,
  SummarizerInput,
} from '../../memory/process-segment';
import { renderSummarizerInput, SUMMARIZER_SYSTEM_PROMPT } from './prompts';
import { segmentSplitSchema } from './schema';

export async function summarizeSegment(
  model: LanguageModel,
  messages: SummarizerInput,
  abortSignal?: AbortSignal,
): Promise<SummarizedPart[]> {
  const { output } = await generateText({
    model,
    instructions: SUMMARIZER_SYSTEM_PROMPT,
    output: Output.object({
      schema: segmentSplitSchema(messages.length),
      name: 'segment_parts',
    }),
    prompt: renderSummarizerInput(messages),
    abortSignal,
  });
  return output.parts;
}
