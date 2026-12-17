'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { fail, ok } from '@/lib/action-result';
import { CHAT_PAGE_SIZE, type MessagesPageDto } from '@/lib/chat/dto';
import { authedAction } from '@/server/dal';
import { deleteChat, renameChat } from './mutations';
import { getMessagesPage } from './queries';

export const renameChatAction = authedAction(
  z.object({
    chatId: z.uuid(),
    title: z.string().trim().min(1, 'Title is empty.').max(120),
  }),
  async ({ chatId, title }, { userId }) => {
    if (!(await renameChat(userId, chatId, title))) {
      return fail('FORBIDDEN', 'Chat not found.');
    }
    refresh();
    return ok({ title });
  },
);

export const deleteChatAction = authedAction(
  z.object({ chatId: z.uuid() }),
  async ({ chatId }, { userId }) => {
    if (!(await deleteChat(userId, chatId))) {
      return fail('FORBIDDEN', 'Chat not found.');
    }
    refresh();
    return ok({ chatId });
  },
);

export const loadOlderMessagesAction = authedAction(
  z.object({ chatId: z.uuid(), beforeMessageId: z.uuid() }),
  async ({ chatId, beforeMessageId }, { userId }) =>
    ok<MessagesPageDto>(
      await getMessagesPage(userId, chatId, CHAT_PAGE_SIZE, beforeMessageId),
    ),
);
