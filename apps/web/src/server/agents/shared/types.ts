import type { MemoryDb } from '../../memory/store';
import type { ResolvedModels } from './models/types';

export type StatusWriter = (label: string) => void;

export type AgentContext = {
  userId: string;
  chatId: string;
  excludeSegmentIds: string[];
  db: MemoryDb;
  models: ResolvedModels;
  status: StatusWriter;
};
