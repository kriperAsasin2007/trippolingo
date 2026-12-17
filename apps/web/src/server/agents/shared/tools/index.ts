import type { AgentContext } from '../types';
import { createRecallTool, type RecallTool } from './recall';

export type ChatToolSet = {
  recall: RecallTool;
};

export function createChatTools(ctx: AgentContext): ChatToolSet {
  return {
    recall: createRecallTool(ctx),
  };
}
