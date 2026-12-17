'use client';

import { PanelLeftOpen } from 'lucide-react';
import { useState } from 'react';
import type { ChatListItemDto } from '@/lib/chat/dto';
import { SettingsDialog } from './settings-dialog';
import { Sidebar } from './sidebar';

export function AppShell({
  children,
  chatsPromise,
}: {
  children: React.ReactNode;
  chatsPromise: Promise<ChatListItemDto[]>;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <div
      data-sidebar={sidebarOpen ? 'open' : 'closed'}
      className="group/shell flex h-full overflow-hidden"
    >
      <Sidebar
        open={sidebarOpen}
        chatsPromise={chatsPromise}
        onCollapse={() => setSidebarOpen(false)}
        onOpenSettings={() => setSettingsOpen(true)}
      />
      <div className="relative flex min-w-0 flex-1 flex-col">
        {!sidebarOpen && (
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open sidebar"
            className="absolute top-3 left-3 z-10 grid size-9 place-items-center rounded-lg border border-line bg-surface text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg"
          >
            <PanelLeftOpen className="size-4.5" aria-hidden />
          </button>
        )}
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
