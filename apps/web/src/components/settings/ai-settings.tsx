'use client';

import { KeyRound, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { inputClass } from '@/components/ui/field';
import type { ActionResult } from '@/lib/action-result';
import type { AiSettingsDto, UserAiProvider } from '@/lib/ai-settings';
import { cn } from '@/lib/cn';
import { handleAuthFailure } from '@/lib/handle-auth-failure';
import {
  deleteProviderKeyAction,
  loadAiSettingsAction,
  saveProviderKeyAction,
  updateAiProvidersAction,
} from '@/server/actions/ai-settings';

type Notice = { kind: 'ok' | 'error'; text: string } | null;

function ProviderKeyRow({
  provider,
  saved,
  disabled,
  onSave,
  onDelete,
}: {
  provider: AiSettingsDto['providers'][number];
  saved: AiSettingsDto['keys'][number] | undefined;
  disabled: boolean;
  onSave: (apiKey: string) => Promise<boolean>;
  onDelete: () => void;
}) {
  const [value, setValue] = useState('');
  const inputId = `ai-key-${provider.id}`;

  return (
    <li className="flex flex-col gap-2 rounded-lg border border-line bg-surface px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium">{provider.label}</p>
          <p className="truncate text-xs text-fg-subtle">
            Chat: {provider.chatModel}
            {provider.embeddingModel
              ? ` · Embeddings: ${provider.embeddingModel}`
              : ' · No embeddings'}
          </p>
        </div>
        {saved && (
          <div className="flex shrink-0 items-center gap-2">
            <span className="flex items-center gap-1 font-mono text-xs text-fg-muted">
              <KeyRound className="size-3.5" aria-hidden />
              {saved.hint}
            </span>
            <button
              type="button"
              onClick={onDelete}
              disabled={disabled}
              aria-label={`Remove ${provider.label} key`}
              className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-danger-soft hover:text-danger"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </div>
        )}
      </div>
      <form
        className="flex gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          if (await onSave(value)) setValue('');
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          {provider.keyLabel}
        </label>
        <input
          id={inputId}
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={saved ? 'Replace key…' : provider.keyPlaceholder}
          className={cn(inputClass, 'h-9 font-mono')}
        />
        <Button
          type="submit"
          variant="secondary"
          className="h-9 shrink-0"
          disabled={disabled || value.trim().length === 0}
        >
          {saved ? 'Replace' : 'Save'}
        </Button>
      </form>
    </li>
  );
}

export function AiSettings() {
  const router = useRouter();
  const [settings, setSettings] = useState<AiSettingsDto | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [pending, startTransition] = useTransition();

  async function apply(
    result: ActionResult<AiSettingsDto>,
    success?: string,
  ): Promise<boolean> {
    if (await handleAuthFailure(result, router)) return false;
    if (!result.ok) {
      setNotice({ kind: 'error', text: result.message ?? 'Could not save.' });
      return false;
    }
    setSettings(result.data);
    setNotice(success ? { kind: 'ok', text: success } : null);
    return true;
  }

  useEffect(() => {
    startTransition(async () => {
      const result = await loadAiSettingsAction({});
      if (await handleAuthFailure(result, router)) return;
      if (result.ok) setSettings(result.data);
      else
        setNotice({ kind: 'error', text: result.message ?? 'Could not load.' });
    });
  }, [router]);

  if (!settings) {
    return <div className="h-40 animate-pulse rounded-lg bg-surface" />;
  }

  const hasKey = (provider: UserAiProvider) =>
    settings.keys.some((key) => key.provider === provider);

  function choose(patch: {
    chatProvider?: UserAiProvider | null;
    embeddingProvider?: UserAiProvider | null;
  }) {
    if (!settings) return;
    const next = {
      chatProvider: settings.chatProvider,
      embeddingProvider: settings.embeddingProvider,
      ...patch,
    };
    const embeddingChanged =
      next.embeddingProvider !== settings.embeddingProvider;
    startTransition(async () => {
      await apply(
        await updateAiProvidersAction(next),
        embeddingChanged
          ? 'Saved. Earlier lessons are being re-indexed in the background.'
          : 'Saved',
      );
    });
  }

  function saveKey(provider: UserAiProvider, apiKey: string) {
    return new Promise<boolean>((resolve) => {
      startTransition(async () => {
        resolve(
          await apply(
            await saveProviderKeyAction({ provider, apiKey }),
            'Key saved',
          ),
        );
      });
    });
  }

  function deleteKey(provider: UserAiProvider) {
    startTransition(async () => {
      await apply(await deleteProviderKeyAction({ provider }), 'Key removed');
    });
  }

  const defaultLabel = (value: string | null) =>
    value ? `App default (${value})` : 'App default (not configured)';

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm text-fg-muted">
          Chat provider
          <Select
            value={settings.chatProvider ?? ''}
            disabled={pending}
            onChange={(event) =>
              choose({
                chatProvider: (event.target.value as UserAiProvider) || null,
              })
            }
          >
            <option value="">{defaultLabel(settings.appDefault.chat)}</option>
            {settings.providers.map((provider) => (
              <option
                key={provider.id}
                value={provider.id}
                disabled={!hasKey(provider.id)}
              >
                {provider.label}
                {hasKey(provider.id) ? '' : ' (add a key)'}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm text-fg-muted">
          Embeddings provider
          <Select
            value={settings.embeddingProvider ?? ''}
            disabled={pending}
            onChange={(event) =>
              choose({
                embeddingProvider:
                  (event.target.value as UserAiProvider) || null,
              })
            }
          >
            <option value="">
              {defaultLabel(settings.appDefault.embedding)}
            </option>
            {settings.providers
              .filter((provider) => provider.supportsEmbeddings)
              .map((provider) => (
                <option
                  key={provider.id}
                  value={provider.id}
                  disabled={!hasKey(provider.id)}
                >
                  {provider.label}
                  {hasKey(provider.id) ? '' : ' (add a key)'}
                </option>
              ))}
          </Select>
        </label>
      </div>
      <p className="text-xs text-fg-subtle">
        Keys are encrypted and never shown again. If a provider rejects your
        key, the chat shows an error instead of using the app’s key.
      </p>
      <ul className="flex flex-col gap-2">
        {settings.providers.map((provider) => (
          <ProviderKeyRow
            key={provider.id}
            provider={provider}
            saved={settings.keys.find((key) => key.provider === provider.id)}
            disabled={pending}
            onSave={(apiKey) => saveKey(provider.id, apiKey)}
            onDelete={() => deleteKey(provider.id)}
          />
        ))}
      </ul>
      <output
        className={cn(
          'block min-h-5 text-xs',
          notice?.kind === 'error' ? 'text-danger' : 'text-success',
        )}
      >
        {pending ? 'Saving…' : (notice?.text ?? '')}
      </output>
    </div>
  );
}
