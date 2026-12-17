'use client';

import { KeyRound, LogOut, Settings2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Suspense, useEffect, useRef, useState, useTransition } from 'react';
import {
  useCurrentUser,
  usePreferences,
} from '@/components/providers/user-provider';
import { AiSettings } from '@/components/settings/ai-settings';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { signOut } from '@/lib/auth-client';
import { cn } from '@/lib/cn';
import type { PreferencesDto } from '@/lib/dto';
import { handleAuthFailure } from '@/lib/handle-auth-failure';
import { LANGUAGE_LABELS, type Language } from '@/lib/languages';
import { updatePreferences } from '@/server/actions/preferences';

type Status =
  { kind: 'idle' } | { kind: 'saved' } | { kind: 'error'; message: string };

type SettingsTab = 'general' | 'ai';

const TABS: { id: SettingsTab; label: string; icon: typeof Settings2 }[] = [
  { id: 'general', label: 'General', icon: Settings2 },
  { id: 'ai', label: 'AI providers', icon: KeyRound },
];

const sectionTitleClass =
  'text-xs font-semibold tracking-wide text-fg-subtle uppercase';

function SectionSkeleton() {
  return <div className="h-16 animate-pulse rounded-lg bg-surface" />;
}

function LanguageSelect({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: Language;
  disabled: boolean;
  onChange: (value: Language) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm text-fg-muted">
      {label}
      <Select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as Language)}
      >
        {Object.entries(LANGUAGE_LABELS).map(([code, name]) => (
          <option key={code} value={code}>
            {name}
          </option>
        ))}
      </Select>
    </label>
  );
}

function LearningSettings() {
  const preferences = usePreferences();
  const router = useRouter();
  const [values, setValues] = useState(preferences);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [pending, startTransition] = useTransition();

  function save(patch: Partial<PreferencesDto>) {
    const previous = values;
    setValues({ ...values, ...patch });
    startTransition(async () => {
      const result = await updatePreferences(patch);
      if (await handleAuthFailure(result, router)) return;
      if (!result.ok) {
        setValues(previous);
        setStatus({
          kind: 'error',
          message: result.message ?? 'Could not save.',
        });
        return;
      }
      setValues(result.data);
      setStatus({ kind: 'saved' });
    });
  }

  const statusText = pending
    ? 'Saving…'
    : status.kind === 'saved'
      ? 'Saved'
      : status.kind === 'error'
        ? status.message
        : '';

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <LanguageSelect
          label="I speak"
          value={values.nativeLanguage}
          disabled={pending}
          onChange={(nativeLanguage) => save({ nativeLanguage })}
        />
        <LanguageSelect
          label="I am learning"
          value={values.targetLanguage}
          disabled={pending}
          onChange={(targetLanguage) => save({ targetLanguage })}
        />
      </div>
      <output
        className={cn(
          'block min-h-5 text-xs',
          status.kind === 'error' ? 'text-danger' : 'text-success',
        )}
      >
        {statusText}
      </output>
    </>
  );
}

function AccountSettings() {
  const user = useCurrentUser();
  const router = useRouter();

  async function onSignOut() {
    await signOut();
    router.replace('/sign-in');
    router.refresh();
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-3 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{user.name}</p>
        <p className="truncate text-xs text-fg-subtle">{user.email}</p>
      </div>
      <Button variant="danger" onClick={onSignOut} className="h-9 shrink-0">
        <LogOut className="size-4" aria-hidden />
        Sign out
      </Button>
    </div>
  );
}

export function SettingsDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<SettingsTab>('general');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="settings-title"
      className="m-auto w-[min(40rem,calc(100vw-2rem))] rounded-card border border-line bg-surface-raised p-0 text-fg shadow-overlay backdrop:bg-black/60 backdrop:backdrop-blur-sm"
    >
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 id="settings-title" className="text-base font-semibold">
          Settings
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings"
          className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-surface-hover hover:text-fg"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      {open && (
        <>
          <div
            role="tablist"
            aria-label="Settings sections"
            className="flex gap-1 border-b border-line px-5"
          >
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`settings-tab-${id}`}
                aria-selected={tab === id}
                aria-controls={`settings-panel-${id}`}
                onClick={() => setTab(id)}
                className={cn(
                  '-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
                  tab === id
                    ? 'border-accent text-fg'
                    : 'border-transparent text-fg-subtle hover:text-fg',
                )}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </button>
            ))}
          </div>
          <div
            role="tabpanel"
            id={`settings-panel-${tab}`}
            aria-labelledby={`settings-tab-${tab}`}
            className="flex h-[min(32rem,70vh)] flex-col gap-6 overflow-y-auto px-5 py-5"
          >
            {tab === 'general' ? (
              <>
                <section className="flex flex-col gap-3">
                  <h3 className={sectionTitleClass}>Learning</h3>
                  <Suspense fallback={<SectionSkeleton />}>
                    <LearningSettings />
                  </Suspense>
                </section>
                <section className="flex flex-col gap-3">
                  <h3 className={sectionTitleClass}>Account</h3>
                  <Suspense fallback={<SectionSkeleton />}>
                    <AccountSettings />
                  </Suspense>
                </section>
              </>
            ) : (
              <section className="flex flex-col gap-3">
                <h3 className={sectionTitleClass}>Providers and keys</h3>
                <AiSettings />
              </section>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}
