import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { ChatView } from '@/components/chat/chat-view';
import { ViewHeader } from '@/components/views/view-header';
import { CHAT_PAGE_SIZE, displayTitle } from '@/lib/chat/dto';
import { getChat, getMessagesPage } from '@/server/chat/queries';
import { requirePageSession } from '@/server/dal';

export const maxDuration = 120;

async function loadChat(id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  const session = await requirePageSession(`/chat/${id}`);
  const chat = await getChat(session.user.id, id);
  if (!chat) notFound();
  return { chat, userId: session.user.id };
}

export async function generateMetadata(
  props: PageProps<'/chat/[id]'>,
): Promise<Metadata> {
  const { id } = await props.params;
  const { chat } = await loadChat(id);
  return { title: displayTitle(chat.title) };
}

export default async function ChatPage(props: PageProps<'/chat/[id]'>) {
  const { id } = await props.params;
  const { chat, userId } = await loadChat(id);
  const page = await getMessagesPage(userId, id, CHAT_PAGE_SIZE);
  return (
    <div className="flex h-full flex-col">
      <ViewHeader title={displayTitle(chat.title)} />
      <ChatView
        key={id}
        chatId={id}
        initialMessages={page.messages}
        initialHasMore={page.hasMore}
      />
    </div>
  );
}
