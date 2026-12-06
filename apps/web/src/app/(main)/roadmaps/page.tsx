import type { Metadata } from 'next';
import { ViewHeader } from '@/components/views/view-header';
import { requirePageSession } from '@/server/dal';

export const metadata: Metadata = { title: 'Roadmaps' };

const ROADMAPS = [
  { title: 'Travel survival kit', level: 'A1', progress: 64, lessons: 18 },
  { title: 'Everyday conversations', level: 'A2', progress: 22, lessons: 24 },
  { title: 'Past tenses, mastered', level: 'B1', progress: 0, lessons: 16 },
  { title: 'Food & restaurants', level: 'A2', progress: 41, lessons: 12 },
];

export default async function RoadmapsPage() {
  await requirePageSession();
  return (
    <div>
      <ViewHeader
        title="Roadmaps"
        subtitle="Structured paths toward your goals"
      />
      <div className="mx-auto grid max-w-5xl gap-4 p-6 sm:grid-cols-2">
        {ROADMAPS.map((roadmap) => (
          <article
            key={roadmap.title}
            className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5 transition-colors hover:border-line-strong"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-medium">{roadmap.title}</h2>
              <span className="rounded-md bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent">
                {roadmap.level}
              </span>
            </div>
            <div>
              <div className="h-1.5 overflow-hidden rounded-full bg-surface-overlay">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${roadmap.progress}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-fg-subtle">
                {roadmap.progress}% · {roadmap.lessons} lessons
              </p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
