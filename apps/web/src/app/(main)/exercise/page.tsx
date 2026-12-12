import type { Metadata } from 'next';
import { ViewHeader } from '@/components/views/view-header';
import { requirePageSession } from '@/server/dal';

export const metadata: Metadata = { title: 'Exercise' };

const OPTIONS = ['sono andato', 'ho andato', 'andavo', 'vado'];

export default async function ExercisePage() {
  await requirePageSession();
  return (
    <div className="flex h-full flex-col">
      <ViewHeader title="Exercise" subtitle="Passato prossimo · 3 of 10" />
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-8 p-6">
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-overlay">
          <div className="h-full w-[30%] rounded-full bg-accent" />
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm text-fg-subtle">Fill in the blank</p>
          <p className="text-2xl font-medium">
            Ieri <span className="rounded-md border-b-2 border-accent px-6" />{' '}
            al mercato.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              className="rounded-xl border border-line-strong bg-surface px-4 py-3 text-left transition-colors hover:border-accent hover:bg-surface-raised"
            >
              {option}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
