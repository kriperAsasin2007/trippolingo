import { UserProvider } from '@/components/providers/user-provider';
import { AppShell } from '@/components/shell/app-shell';
import { getMyChats } from '@/server/chat/queries';
import { requirePageSession } from '@/server/dal';
import { getMyPreferences } from '@/server/queries/preferences';
import { getCurrentUser } from '@/server/queries/user';

export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requirePageSession();
  return (
    <UserProvider
      userPromise={getCurrentUser()}
      preferencesPromise={getMyPreferences()}
    >
      <AppShell chatsPromise={getMyChats()}>{children}</AppShell>
    </UserProvider>
  );
}
