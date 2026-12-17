import type { MemoryConfig } from './config';
import type { OpenSegment, Role } from './types';
import { MESSAGE_ROLE } from '@/lib/chat/constants';

export type UnsegmentedMessage = {
  id: string;
  role: Role;
  tokenCount: number;
  isShort: boolean;
  createdAt: Date;
};

export type PlannedSegment = {
  segmentId: string | null;
  messageIds: string[];
  tokenCount: number;
  startedAt: Date;
  endedAt: Date | null;
  closed: boolean;
};

type Current = PlannedSegment & {
  lastAt: Date | null;
};

function fromOpen(open: OpenSegment): Current {
  return {
    segmentId: open.id,
    messageIds: [],
    tokenCount: open.tokenCount,
    startedAt: open.startedAt,
    endedAt: null,
    closed: false,
    lastAt: open.lastMessageAt,
  };
}

function startNew(message: UnsegmentedMessage): Current {
  return {
    segmentId: null,
    messageIds: [],
    tokenCount: 0,
    startedAt: message.createdAt,
    endedAt: null,
    closed: false,
    lastAt: null,
  };
}

function close(current: Current): PlannedSegment {
  return {
    segmentId: current.segmentId,
    messageIds: current.messageIds,
    tokenCount: current.tokenCount,
    startedAt: current.startedAt,
    endedAt: current.lastAt,
    closed: true,
  };
}

function keepOpen(current: Current): PlannedSegment {
  return {
    segmentId: current.segmentId,
    messageIds: current.messageIds,
    tokenCount: current.tokenCount,
    startedAt: current.startedAt,
    endedAt: null,
    closed: false,
  };
}

export function planSegments(
  open: OpenSegment | null,
  messages: UnsegmentedMessage[],
  config: Pick<MemoryConfig, 'segment'>,
): PlannedSegment[] {
  const { maxTokens, idleGapMinutes } = config.segment;
  const planned: PlannedSegment[] = [];
  let current: Current | null = open ? fromOpen(open) : null;

  for (const message of messages) {
    const idle =
      current !== null &&
      current.lastAt !== null &&
      !message.isShort &&
      message.createdAt.getTime() - current.lastAt.getTime() >=
        idleGapMinutes * 60_000;
    if (current && idle) {
      planned.push(close(current));
      current = null;
    }

    current ??= startNew(message);
    current.messageIds.push(message.id);
    current.tokenCount += message.tokenCount;
    current.lastAt = message.createdAt;

    if (
      message.role === MESSAGE_ROLE.assistant &&
      current.tokenCount >= maxTokens
    ) {
      planned.push(close(current));
      current = null;
    }
  }

  if (current) planned.push(keepOpen(current));

  return planned.filter(
    (segment) => segment.messageIds.length > 0 || segment.closed,
  );
}
