import type { MemoryConfig } from './config';
import type { MemoryDb } from './store';
import { planSegments } from './segments';
import {
  applySegmentPlan,
  getOpenSegment,
  getUnsegmentedMessages,
  lockChat,
} from './store';

export type SegmentChatDeps = {
  db: MemoryDb;
  config: Pick<MemoryConfig, 'segment'>;
};

export type SegmentChatInput = {
  userId: string;
  chatId: string;
};

export async function segmentChat(
  deps: SegmentChatDeps,
  { userId, chatId }: SegmentChatInput,
): Promise<string[]> {
  return deps.db.transaction(async (tx) => {
    await lockChat(tx, chatId);
    const open = await getOpenSegment(tx, userId, chatId);
    const messages = await getUnsegmentedMessages(tx, userId, chatId);
    const plan = planSegments(open, messages, deps.config);
    return applySegmentPlan(tx, userId, chatId, plan);
  });
}
