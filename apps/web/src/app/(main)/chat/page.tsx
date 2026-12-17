import type { Metadata } from 'next';
import { ChatView } from '@/components/chat/chat-view';
import { ViewHeader } from '@/components/views/view-header';
import { requirePageSession } from '@/server/dal';

export const metadata: Metadata = { title: 'New chat' };
export const maxDuration = 120;

export default async function NewChatPage() {
  await requirePageSession('/chat');
  return (
    <div className="flex h-full flex-col">
      <ViewHeader title="New chat" subtitle="Practise with your tutor" />
      <ChatView chatId={null} initialMessages={[]} initialHasMore={false} />
    </div>
  );
}
