import { isStepCount, ToolLoopAgent } from 'ai';
import { memoryConfig } from '../../memory/config';
import { createChatTools, type ChatToolSet } from '../shared/tools';
import type { AgentContext } from '../shared/types';

export type TutorAgent = ToolLoopAgent<never, ChatToolSet>;

export function createTutorAgent(
  ctx: AgentContext,
  instructions: string,
): TutorAgent {
  return new ToolLoopAgent({
    id: 'tutor',
    model: ctx.models.chat.model,
    instructions,
    tools: createChatTools(ctx),
    stopWhen: isStepCount(memoryConfig.agent.maxSteps),
  });
}
