export type JobPayloads = {
  'chat.segment': { userId: string; chatId: string };
  'segment.process': { segmentId: string };
  'embeddings.reindex': { userId: string };
};

export type JobName = keyof JobPayloads;

export type JobHandler<N extends JobName> = (
  payload: JobPayloads[N],
  meta: { attempt: number; jobs: Jobs },
) => Promise<void>;

export type JobHandlers = { [N in JobName]: JobHandler<N> };

export interface Jobs {
  enqueue<N extends JobName>(name: N, payload: JobPayloads[N]): Promise<void>;
}
