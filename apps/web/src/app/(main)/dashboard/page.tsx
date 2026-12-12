import type { Metadata } from 'next';
import { ViewHeader } from '@/components/views/view-header';
import { LANGUAGE_LABELS } from '@/lib/languages';
import { requirePageSession } from '@/server/dal';
import { getMyPreferences } from '@/server/queries/preferences';

export const metadata: Metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const { user } = await requirePageSession();
  const preferences = await getMyPreferences();
  return (
    <div>
      <ViewHeader title="Dashboard" />
      <div className="mx-auto flex max-w-2xl flex-col gap-4 p-6">
        <div className="rounded-card border border-line bg-surface p-5">
          <p className="text-sm text-fg-subtle">Signed in as</p>
          <p data-testid="dashboard-email" className="mt-1 text-lg font-medium">
            {user.email}
          </p>
        </div>
        <div className="rounded-card border border-line bg-surface p-5 text-sm text-fg-muted">
          Learning{' '}
          <span className="font-medium text-fg">
            {LANGUAGE_LABELS[preferences.targetLanguage]}
          </span>{' '}
          from{' '}
          <span className="font-medium text-fg">
            {LANGUAGE_LABELS[preferences.nativeLanguage]}
          </span>
          . Change this in Settings.
        </div>
      </div>
    </div>
  );
}
