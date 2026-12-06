import { ArrowUp, Mic, Sparkles } from 'lucide-react';
import type { Metadata } from 'next';
import { ViewHeader } from '@/components/views/view-header';
import { requirePageSession } from '@/server/dal';

export const metadata: Metadata = { title: 'Chat' };

const SAMPLE_MESSAGES = [
  {
    role: 'assistant',
    text: 'Ciao! Oggi facciamo pratica al bar. Cosa vuoi ordinare?',
  },
  { role: 'user', text: 'Vorrei un cappuccino e un cornetto, per favore.' },
  {
    role: 'assistant',
    text: 'Perfetto! Very natural. Tip: in Italy a cappuccino is usually a morning drink. Prova a chiedere il conto.',
  },
] as const;

export default async function ChatPage() {
  await requirePageSession();
  return (
    <div className="flex h-full flex-col">
      <ViewHeader
        title="Ordering coffee in Rome"
        subtitle="Italian · A2 roleplay"
      />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-8">
          {SAMPLE_MESSAGES.map((message, index) =>
            message.role === 'assistant' ? (
              <div key={index} className="flex gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
                  <Sparkles className="size-4" aria-hidden />
                </span>
                <p className="pt-1 text-[15px] leading-relaxed text-fg">
                  {message.text}
                </p>
              </div>
            ) : (
              <div key={index} className="flex justify-end">
                <p className="max-w-[80%] rounded-2xl rounded-br-md bg-surface-overlay px-4 py-2.5 text-[15px] leading-relaxed">
                  {message.text}
                </p>
              </div>
            ),
          )}
        </div>
      </div>
      <div className="px-6 pb-6">
        <form className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-line-strong bg-surface p-2 focus-within:border-accent">
          <label htmlFor="composer" className="sr-only">
            Message
          </label>
          <textarea
            id="composer"
            rows={1}
            placeholder="Scrivi un messaggio…"
            className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-[15px] text-fg placeholder:text-fg-subtle focus:outline-none"
          />
          <button
            type="button"
            aria-label="Voice input"
            disabled
            className="grid size-9 place-items-center rounded-lg text-fg-subtle disabled:opacity-60"
          >
            <Mic className="size-4.5" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Send message"
            disabled
            className="grid size-9 place-items-center rounded-lg bg-accent text-fg-inverse disabled:opacity-50"
          >
            <ArrowUp className="size-4.5" aria-hidden />
          </button>
        </form>
        <p className="mt-2 text-center text-xs text-fg-subtle">
          Messaging is not wired up yet.
        </p>
      </div>
    </div>
  );
}
