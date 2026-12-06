'use client';

import {
  Dumbbell,
  Map,
  MessageSquare,
  PanelLeftClose,
  Plus,
  Settings,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense } from 'react';
import { useCurrentUser } from '@/components/providers/user-provider';
import { Logo } from '@/components/ui/logo';
import { cn } from '@/lib/cn';

const VIEWS = [
  { href: '/', label: 'Chat', icon: MessageSquare },
  { href: '/roadmaps', label: 'Roadmaps', icon: Map },
  { href: '/exercise', label: 'Exercise', icon: Dumbbell },
] as const;

const PLACEHOLDER_CHATS = [
  {
    group: 'Today',
    items: ['Ordering coffee in Rome', 'Past tense: passato prossimo'],
  },
  {
    group: 'Yesterday',
    items: ['Asking for directions', 'Train station vocabulary'],
  },
  {
    group: 'Previous 7 days',
    items: [
      'Hotel check-in roleplay',
      'Numbers and prices',
      'Small talk with locals',
      'Restaurant reservations',
    ],
  },
];

type Props = {
  open: boolean;
  onCollapse: () => void;
  onOpenSettings: () => void;
};

function SidebarUser() {
  const user = useCurrentUser();
  return (
    <Link
      href="/profile"
      className="flex min-w-0 flex-1 items-center gap-2 rounded-lg p-1.5 transition-colors hover:bg-surface-hover"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-overlay text-sm font-semibold text-accent">
        {(user.name || user.email).slice(0, 1).toUpperCase()}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-fg">
          {user.name || 'Profile'}
        </span>
        <span className="block truncate text-xs text-fg-subtle">
          {user.email}
        </span>
      </span>
    </Link>
  );
}

function SidebarUserSkeleton() {
  return (
    <div className="flex flex-1 items-center gap-2 p-1.5">
      <span className="size-8 shrink-0 animate-pulse rounded-full bg-surface-overlay" />
      <span className="h-3 w-28 animate-pulse rounded bg-surface-overlay" />
    </div>
  );
}

export function Sidebar({ open, onCollapse, onOpenSettings }: Props) {
  const pathname = usePathname();

  return (
    <aside
      aria-label="Sidebar"
      aria-hidden={!open}
      inert={!open}
      className={cn(
        'flex h-full shrink-0 flex-col overflow-hidden border-line bg-surface transition-[width,border-color] duration-300 ease-out',
        open ? 'w-72 border-r' : 'w-0 border-r-0 border-transparent',
      )}
    >
      <div className="flex w-72 flex-1 flex-col overflow-hidden">
        <div className="flex h-14 items-center justify-between px-3">
          <Link href="/" className="rounded-lg px-1">
            <Logo />
          </Link>
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Collapse sidebar"
            className="grid size-9 place-items-center rounded-lg text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg"
          >
            <PanelLeftClose className="size-4.5" aria-hidden />
          </button>
        </div>

        <nav aria-label="Views" className="px-3">
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-canvas p-1">
            {VIEWS.map(({ href, label, icon: Icon }) => {
              const active =
                href === '/' ? pathname === '/' : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex flex-col items-center gap-1 rounded-lg py-2 text-xs font-medium transition-colors',
                    active
                      ? 'bg-surface-overlay text-fg shadow-sm'
                      : 'text-fg-subtle hover:bg-surface-hover hover:text-fg',
                  )}
                >
                  <Icon
                    className={cn('size-4', active && 'text-accent')}
                    aria-hidden
                  />
                  {label}
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="px-3 pt-3">
          <Link
            href="/"
            className="flex h-9 w-full items-center gap-2 rounded-lg border border-dashed border-line-strong px-3 text-sm text-fg-muted transition-colors hover:border-accent hover:text-fg"
          >
            <Plus className="size-4" aria-hidden />
            New chat
          </Link>
        </div>

        <div className="mt-4 min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          {PLACEHOLDER_CHATS.map((section) => (
            <section key={section.group} className="mb-4">
              <h2 className="px-2 pb-1 text-xs font-medium text-fg-subtle">
                {section.group}
              </h2>
              <ul>
                {section.items.map((title, index) => (
                  <li key={title}>
                    <button
                      type="button"
                      className={cn(
                        'w-full truncate rounded-lg px-2 py-1.5 text-left text-sm transition-colors',
                        section.group === 'Today' &&
                          index === 0 &&
                          pathname === '/'
                          ? 'bg-surface-overlay text-fg'
                          : 'text-fg-muted hover:bg-surface-hover hover:text-fg',
                      )}
                    >
                      {title}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className="flex items-center gap-2 border-t border-line p-3">
          <Suspense fallback={<SidebarUserSkeleton />}>
            <SidebarUser />
          </Suspense>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open settings"
            className="grid size-9 shrink-0 place-items-center rounded-lg text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg"
          >
            <Settings className="size-4.5" aria-hidden />
          </button>
        </div>
      </div>
    </aside>
  );
}
