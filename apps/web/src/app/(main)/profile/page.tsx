import type { Metadata } from 'next';
import { ViewHeader } from '@/components/views/view-header';
import { requirePageSession } from '@/server/dal';

export const metadata: Metadata = { title: 'Profile' };

export default async function ProfilePage() {
  const { user } = await requirePageSession();
  return (
    <div>
      <ViewHeader title="Profile" />
      <div className="mx-auto flex max-w-2xl flex-col gap-6 p-6">
        <div className="flex items-center gap-4">
          <span className="grid size-16 place-items-center rounded-full bg-surface-overlay text-2xl font-semibold text-accent">
            {(user.name || user.email).slice(0, 1).toUpperCase()}
          </span>
          <div>
            <h2 className="text-lg font-semibold">{user.name}</h2>
            <p className="text-sm text-fg-muted">{user.email}</p>
          </div>
        </div>
        <dl className="grid gap-3 sm:grid-cols-3">
          {[
            ['Current streak', '—'],
            ['Lessons completed', '—'],
            ['Member since', user.createdAt.toLocaleDateString('en-GB')],
          ].map(([label, value]) => (
            <div
              key={label}
              className="rounded-card border border-line bg-surface p-4"
            >
              <dt className="text-xs text-fg-subtle">{label}</dt>
              <dd className="mt-1 text-lg font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
