import 'server-only';
import { and, eq, sql } from 'drizzle-orm';
import type { ChatMessagePart } from '@/lib/chat/message';
import { titleFromText } from '@/lib/chat/dto';
import { db } from '@/server/db';
import { chat, chatMessage } from '@/server/db/schema';
import { memoryConfig } from '@/server/memory/config';
import { estimateTokens, isShortMessage } from '@/server/memory/tokens';
import { MESSAGE_ROLE, type ConversationRole } from '@/lib/chat/constants';

export async function createChat(userId: string): Promise<string> {
  const [row] = await db
    .insert(chat)
    .values({ userId })
    .returning({ id: chat.id });
  if (!row) throw new Error('Could not create chat.');
  return row.id;
}

export async function renameChat(
  userId: string,
  chatId: string,
  title: string,
): Promise<boolean> {
  const rows = await db
    .update(chat)
    .set({ title })
    .where(and(eq(chat.id, chatId), eq(chat.userId, userId)))
    .returning({ id: chat.id });
  return rows.length > 0;
}

export async function deleteChat(
  userId: string,
  chatId: string,
): Promise<boolean> {
  const rows = await db
    .delete(chat)
    .where(and(eq(chat.id, chatId), eq(chat.userId, userId)))
    .returning({ id: chat.id });
  return rows.length > 0;
}

export type SavedMessage = {
  id: string;
  text: string;
  tokenCount: number;
  isShort: boolean;
  createdAt: Date;
};

export async function saveMessage(input: {
  id?: string;
  userId: string;
  chatId: string;
  role: ConversationRole;
  parts: ChatMessagePart[];
  text: string;
  at: Date;
  setTitleFrom?: string;
}): Promise<SavedMessage> {
  const tokenCount = estimateTokens(input.text, memoryConfig);
  const isShort =
    input.role === MESSAGE_ROLE.user
      ? isShortMessage(input.text, memoryConfig)
      : false;
  return db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(chatMessage)
      .values({
        id: input.id,
        chatId: input.chatId,
        userId: input.userId,
        role: input.role,
        parts: input.parts,
        text: input.text,
        tokenCount,
        isShort,
        createdAt: input.at,
      })
      .returning({ id: chatMessage.id });
    if (!inserted) throw new Error('Could not save message.');
    await tx
      .update(chat)
      .set({
        lastMessageAt: input.at,
        ...(input.setTitleFrom
          ? {
              title: sql`coalesce(${chat.title}, ${titleFromText(input.setTitleFrom)})`,
            }
          : {}),
      })
      .where(and(eq(chat.id, input.chatId), eq(chat.userId, input.userId)));
    return {
      id: inserted.id,
      text: input.text,
      tokenCount,
      isShort,
      createdAt: input.at,
    };
  });
}
