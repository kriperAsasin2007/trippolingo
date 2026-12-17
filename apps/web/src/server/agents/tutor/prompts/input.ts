import type { RecalledSegment } from '../../../memory/types';
import { formatWhen } from '../../shared/prompts/format';
import { xmlBlock, xmlText } from '../../shared/prompts/xml';

export type TutorInputVars = {
  message: string;
  now: Date;
  currentChatId: string;
  recalled: RecalledSegment[];
};

export function renderRecalledSegment(
  segment: RecalledSegment,
  currentChatId: string,
): string {
  const summary =
    segment.mode === 'summary' && segment.summary
      ? [xmlText('summary', segment.summary)]
      : [];
  const messages = segment.messages.map((message) =>
    xmlText('message', message.text, {
      role: message.role,
      at: formatWhen(message.createdAt),
    }),
  );
  return xmlBlock('segment', [...summary, ...messages], {
    id: segment.segmentId,
    chat: segment.chatId === currentChatId ? 'this chat' : 'another chat',
    started_at: formatWhen(segment.startedAt),
    title: segment.title ?? undefined,
  });
}

export function renderTutorInput(vars: TutorInputVars): string {
  const context = [xmlText('now', formatWhen(vars.now))];
  if (vars.recalled.length > 0) {
    context.push(
      xmlBlock(
        'recalled_memory',
        vars.recalled.map((segment) =>
          renderRecalledSegment(segment, vars.currentChatId),
        ),
      ),
    );
  }
  return [xmlBlock('context', context), xmlText('message', vars.message)].join(
    '\n',
  );
}
