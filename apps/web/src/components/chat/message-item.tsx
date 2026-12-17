'use client';

import { Sparkles } from 'lucide-react';
import { memo } from 'react';
import type { ChatUIMessage } from '@/lib/chat/message';
import { Markdown } from './markdown';
import { MESSAGE_ROLE } from '@/lib/chat/constants';

export const MessageItem = memo(function MessageItem({
  message,
  streaming,
}: {
  message: ChatUIMessage;
  streaming: boolean;
}) {
  if (message.role === MESSAGE_ROLE.user) {
    const text = message.parts
      .flatMap((part) => (part.type === 'text' ? [part.text] : []))
      .join('\n');
    return (
      <div className="flex justify-end" data-role="user">
        <p className="max-w-[80%] rounded-2xl rounded-br-md bg-surface-overlay px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap">
          {text}
        </p>
      </div>
    );
  }
  return (
    <div className="flex gap-3" data-role="assistant">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
        <Sparkles className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 pt-1 text-[15px] leading-relaxed text-fg">
        {message.parts.map((part, index) =>
          part.type === 'text' ? (
            <Markdown
              key={index}
              text={part.text}
              streaming={streaming && part.state === 'streaming'}
            />
          ) : null,
        )}
      </div>
    </div>
  );
});
