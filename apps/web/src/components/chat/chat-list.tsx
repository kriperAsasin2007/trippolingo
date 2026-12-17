'use client';

import { Check, MoreHorizontal, Pencil, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { use, useEffect, useRef, useState, useTransition } from 'react';
import { cn } from '@/lib/cn';
import { displayTitle, type ChatListItemDto } from '@/lib/chat/dto';
import { handleAuthFailure } from '@/lib/handle-auth-failure';
import { deleteChatAction, renameChatAction } from '@/server/chat/actions';

type Group = { label: string; items: ChatListItemDto[] };

function groupChats(chats: ChatListItemDto[], now = new Date()): Group[] {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const day = 86_400_000;
  const groups: Group[] = [
    { label: 'Today', items: [] },
    { label: 'Yesterday', items: [] },
    { label: 'Previous 7 days', items: [] },
    { label: 'Older', items: [] },
  ];
  for (const chat of chats) {
    const at = new Date(chat.lastMessageAt).getTime();
    const index =
      at >= startOfToday.getTime()
        ? 0
        : at >= startOfToday.getTime() - day
          ? 1
          : at >= startOfToday.getTime() - 7 * day
            ? 2
            : 3;
    groups[index]?.items.push(chat);
  }
  return groups.filter((group) => group.items.length > 0);
}

function ChatRow({ chat, active }: { chat: ChatListItemDto; active: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<'view' | 'menu' | 'rename' | 'confirm'>(
    'view',
  );
  const [title, setTitle] = useState(chat.title ?? '');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const titleInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mode === 'rename') titleInput.current?.focus();
  }, [mode]);

  function rename() {
    startTransition(async () => {
      const result = await renameChatAction({ chatId: chat.id, title });
      if (await handleAuthFailure(result, router)) return;
      if (!result.ok) {
        setError(result.message ?? 'Could not rename.');
        return;
      }
      setError(null);
      setMode('view');
    });
  }

  function remove() {
    startTransition(async () => {
      const result = await deleteChatAction({ chatId: chat.id });
      if (await handleAuthFailure(result, router)) return;
      if (!result.ok) {
        setError(result.message ?? 'Could not delete.');
        return;
      }
      if (active) router.replace('/chat');
    });
  }

  if (mode === 'rename') {
    return (
      <form
        className="flex items-center gap-1 px-1 py-0.5"
        onSubmit={(event) => {
          event.preventDefault();
          rename();
        }}
      >
        <input
          ref={titleInput}
          aria-label="Chat title"
          value={title}
          maxLength={120}
          onChange={(event) => setTitle(event.target.value)}
          onKeyDown={(event) => event.key === 'Escape' && setMode('view')}
          className="h-8 min-w-0 flex-1 rounded-md border border-line-strong bg-canvas px-2 text-sm focus:border-accent focus:outline-none"
        />
        <button
          type="submit"
          disabled={pending}
          aria-label="Save title"
          className="grid size-7 place-items-center rounded-md text-fg-muted hover:bg-surface-hover hover:text-fg"
        >
          <Check className="size-3.5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => setMode('view')}
          aria-label="Cancel rename"
          className="grid size-7 place-items-center rounded-md text-fg-muted hover:bg-surface-hover hover:text-fg"
        >
          <X className="size-3.5" aria-hidden />
        </button>
        {error && <p className="sr-only">{error}</p>}
      </form>
    );
  }

  return (
    <div className="group/row relative">
      <Link
        href={`/chat/${chat.id}`}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'block truncate rounded-lg py-1.5 pr-8 pl-2 text-sm transition-colors',
          active
            ? 'bg-surface-overlay text-fg'
            : 'text-fg-muted hover:bg-surface-hover hover:text-fg',
        )}
      >
        {displayTitle(chat.title)}
      </Link>
      <button
        type="button"
        aria-label={`Options for ${displayTitle(chat.title)}`}
        aria-expanded={mode === 'menu' || mode === 'confirm'}
        onClick={() => setMode(mode === 'view' ? 'menu' : 'view')}
        className={cn(
          'absolute top-1/2 right-1 grid size-6 -translate-y-1/2 place-items-center rounded-md text-fg-subtle hover:bg-surface-hover hover:text-fg',
          mode === 'view' &&
            'opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100',
        )}
      >
        <MoreHorizontal className="size-3.5" aria-hidden />
      </button>
      {(mode === 'menu' || mode === 'confirm') && (
        <div className="absolute top-full right-0 z-20 mt-1 w-44 rounded-lg border border-line bg-surface-raised p-1 text-sm shadow-overlay">
          {mode === 'menu' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setTitle(chat.title ?? '');
                  setMode('rename');
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-surface-hover"
              >
                <Pencil className="size-3.5" aria-hidden />
                Rename
              </button>
              <button
                type="button"
                onClick={() => setMode('confirm')}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-danger hover:bg-danger-soft"
              >
                <Trash2 className="size-3.5" aria-hidden />
                Delete
              </button>
            </>
          ) : (
            <div className="flex flex-col gap-2 p-1">
              <p className="text-xs text-fg-muted">
                Delete this chat and its memory? This cannot be undone.
              </p>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={remove}
                  disabled={pending}
                  className="flex-1 rounded-md bg-danger-soft px-2 py-1 text-xs font-medium text-danger hover:bg-danger/25"
                >
                  {pending ? 'Deleting…' : 'Delete'}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('view')}
                  className="flex-1 rounded-md px-2 py-1 text-xs hover:bg-surface-hover"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
          {error && <p className="px-2 py-1 text-xs text-danger">{error}</p>}
        </div>
      )}
    </div>
  );
}

export function ChatList({
  chatsPromise,
}: {
  chatsPromise: Promise<ChatListItemDto[]>;
}) {
  const chats = use(chatsPromise);
  const pathname = usePathname();
  if (chats.length === 0) {
    return (
      <p className="px-2 text-xs text-fg-subtle">
        No chats yet. Start one above.
      </p>
    );
  }
  return (
    <nav aria-label="Chats">
      {groupChats(chats).map((group) => (
        <section key={group.label} className="mb-4">
          <h2 className="px-2 pb-1 text-xs font-medium text-fg-subtle">
            {group.label}
          </h2>
          <ul>
            {group.items.map((chat) => (
              <li key={chat.id}>
                <ChatRow chat={chat} active={pathname === `/chat/${chat.id}`} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}

export function ChatListSkeleton() {
  return (
    <div className="flex flex-col gap-2 px-2">
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className="h-4 animate-pulse rounded bg-surface-overlay"
        />
      ))}
    </div>
  );
}
