import 'server-only';
import { and, desc, eq, lt, or } from 'drizzle-orm';
import { cache } from 'react';
import type { ChatDto, ChatListItemDto, MessagesPageDto } from '@/lib/chat/dto';
import type { ChatUIMessage } from '@/lib/chat/message';
import { requirePageSession } from '@/server/dal';
import { db } from '@/server/db';
import { chat, chatMessage } from '@/server/db/schema';

type MessageRow = typeof chatMessage.$inferSelect;

export function toUIMessage(
  row: Pick<MessageRow, 'id' | 'role' | 'parts' | 'createdAt'>,
): ChatUIMessage {
  return {
    id: row.id,
    role: row.role,
    parts: row.parts,
    metadata: { createdAt: row.createdAt.toISOString() },
  };
}

export async function listChats(userId: string): Promise<ChatListItemDto[]> {
  const rows = await db
    .select({
      id: chat.id,
      title: chat.title,
      lastMessageAt: chat.lastMessageAt,
    })
    .from(chat)
    .where(eq(chat.userId, userId))
    .orderBy(desc(chat.lastMessageAt), desc(chat.id))
    .limit(200);
  return rows.map((row) => ({
    ...row,
    lastMessageAt: row.lastMessageAt.toISOString(),
  }));
}

export async function getChat(
  userId: string,
  chatId: string,
): Promise<(ChatDto & { lastMessageAt: Date }) | null> {
  const [row] = await db
    .select({
      id: chat.id,
      title: chat.title,
      lastMessageAt: chat.lastMessageAt,
    })
    .from(chat)
    .where(and(eq(chat.id, chatId), eq(chat.userId, userId)))
    .limit(1);
  return row ?? null;
}

export async function getMessagesPage(
  userId: string,
  chatId: string,
  limit: number,
  beforeMessageId?: string,
): Promise<MessagesPageDto> {
  let cursor: { createdAt: Date; id: string } | undefined;
  if (beforeMessageId) {
    const [row] = await db
      .select({ createdAt: chatMessage.createdAt, id: chatMessage.id })
      .from(chatMessage)
      .where(
        and(
          eq(chatMessage.id, beforeMessageId),
          eq(chatMessage.chatId, chatId),
          eq(chatMessage.userId, userId),
        ),
      )
      .limit(1);
    if (!row) return { messages: [], hasMore: false };
    cursor = row;
  }
  const rows = await db
    .select({
      id: chatMessage.id,
      role: chatMessage.role,
      parts: chatMessage.parts,
      createdAt: chatMessage.createdAt,
    })
    .from(chatMessage)
    .where(
      and(
        eq(chatMessage.userId, userId),
        eq(chatMessage.chatId, chatId),
        cursor
          ? or(
              lt(chatMessage.createdAt, cursor.createdAt),
              and(
                eq(chatMessage.createdAt, cursor.createdAt),
                lt(chatMessage.id, cursor.id),
              ),
            )
          : undefined,
      ),
    )
    .orderBy(desc(chatMessage.createdAt), desc(chatMessage.id))
    .limit(limit + 1);
  const hasMore = rows.length > limit;
  return {
    messages: rows.slice(0, limit).reverse().map(toUIMessage),
    hasMore,
  };
}

export const getMyChats = cache(async (): Promise<ChatListItemDto[]> => {
  const session = await requirePageSession();
  return listChats(session.user.id);
});
