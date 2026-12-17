'use client';

import { ArrowUp, Square } from 'lucide-react';
import { useRef, useState } from 'react';
import { MAX_USER_MESSAGE_CHARS } from '@/lib/chat/message';

export function Composer({
  busy,
  disabled,
  onSend,
  onStop,
}: {
  busy: boolean;
  disabled?: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
}) {
  const [value, setValue] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);

  function submit() {
    const text = value.trim();
    if (!text || busy || disabled) return;
    onSend(text);
    setValue('');
    requestAnimationFrame(() => ref.current?.focus());
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-line-strong bg-surface p-2 focus-within:border-accent"
    >
      <label htmlFor="composer" className="sr-only">
        Message
      </label>
      <textarea
        id="composer"
        ref={ref}
        rows={1}
        value={value}
        maxLength={MAX_USER_MESSAGE_CHARS}
        disabled={disabled}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (
            event.key === 'Enter' &&
            !event.shiftKey &&
            !event.nativeEvent.isComposing
          ) {
            event.preventDefault();
            submit();
          }
        }}
        placeholder="Scrivi un messaggio…"
        className="field-sizing-content max-h-40 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-[15px] text-fg placeholder:text-fg-subtle focus:outline-none"
      />
      {busy ? (
        <button
          type="button"
          onClick={onStop}
          aria-label="Stop generating"
          className="grid size-9 place-items-center rounded-lg border border-line-strong text-fg-muted hover:bg-surface-hover hover:text-fg"
        >
          <Square className="size-4" aria-hidden />
        </button>
      ) : (
        <button
          type="submit"
          aria-label="Send message"
          disabled={!value.trim() || disabled}
          className="grid size-9 place-items-center rounded-lg bg-accent text-fg-inverse disabled:opacity-50"
        >
          <ArrowUp className="size-4.5" aria-hidden />
        </button>
      )}
    </form>
  );
}
