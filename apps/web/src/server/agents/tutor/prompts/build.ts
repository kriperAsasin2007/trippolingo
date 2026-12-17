import type { ModelMessage } from 'ai';
import type { Language } from '../../../../lib/languages';
import type { MemoryConfig } from '../../../memory/config';
import { selectContext, type ContextSelection } from '../../../memory/context';
import type { RecalledSegment, StoredMessage } from '../../../memory/types';
import { renderRecalledSegment, renderTutorInput } from './input';
import { renderTutorSystemPrompt } from './system';
import { MESSAGE_ROLE } from '@/lib/chat/constants';

export type TutorPromptVars = {
  nativeLanguage: Language;
  targetLanguage: Language;
  now: Date;
  message: string;
  currentChatId: string;
  recent: StoredMessage[];
  recalled: RecalledSegment[];
  countTokens: (text: string) => number;
  config: Pick<MemoryConfig, 'context'>;
};

export type TutorPrompt = {
  system: string;
  messages: ModelMessage[];
  usage: ContextSelection['usage'];
};

export function buildTutorPrompt(vars: TutorPromptVars): TutorPrompt {
  const system = renderTutorSystemPrompt(vars);
  const inputBase = {
    message: vars.message,
    now: vars.now,
    currentChatId: vars.currentChatId,
  };
  const selection = selectContext({
    systemTokens: vars.countTokens(system),
    inputEnvelopeTokens: vars.countTokens(
      renderTutorInput({ ...inputBase, recalled: [] }),
    ),
    recent: vars.recent,
    recalled: vars.recalled,
    recalledCost: (segment) =>
      vars.countTokens(renderRecalledSegment(segment, vars.currentChatId)),
    config: vars.config,
  });
  return {
    system,
    messages: [
      ...selection.recent.map((message): ModelMessage => ({
        role: message.role,
        content: message.text,
      })),
      {
        role: MESSAGE_ROLE.user,
        content: renderTutorInput({
          ...inputBase,
          recalled: selection.recalled,
        }),
      },
    ],
    usage: selection.usage,
  };
}
