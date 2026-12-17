# Background jobs

Code that needs background work calls `jobs.enqueue(name, payload)`. Names and payloads are listed in `JobPayloads` (`types.ts`):

| Name                 | Payload              | Handler                                                                                         |
| -------------------- | -------------------- | ----------------------------------------------------------------------------------------------- |
| `chat.segment`       | `{ userId, chatId }` | `memory/segment-chat.ts#segmentChat`, after every turn                                          |
| `segment.process`    | `{ segmentId }`      | `memory/process-segment.ts#processSegment`, queued by `chat.segment` for each segment it closed |
| `embeddings.reindex` | `{ userId }`         | `memory/reindex.ts#reindexUserEmbeddings`, after the user switches embedding provider           |

Handlers get `{ attempt, jobs }`, so one job can queue the next.

## Segmenting

`chat.segment` is the only place that opens, fills and closes segments. The request path only saves messages, with no segment.

1. Under a per-chat advisory lock, it loads the chat's open segment and every message that has no segment yet.
2. `planSegments` (pure, in `memory/segments.ts`) walks those messages in order:
   - an idle gap before a substantive message closes the current segment;
   - each message joins the current segment, or starts a new one;
   - reaching the token limit closes the segment after an assistant reply, so a question and its answer stay together.

   A segment stays open until one of these happens. Leaving a chat does not close it; topic changes inside a segment are split later by the summarizer.

3. `applySegmentPlan` saves the plan in the same transaction and returns the IDs of the segments it closed.
4. The handler queues one `segment.process` per closed segment. Each is summarized and embedded on its own, with its own retries.

`chat.segment` works from "messages without a segment", so a late or lost run is caught up by the next one. A `segment.process` that fails every retry leaves its segment `closed`; the sweep below picks it up.

## Current implementation

`createRequestJobs()` gives each request its own in-memory queue. `runJobsAfterResponse(jobs, waitFor)` registers a Next.js `after()` callback that drains the queue after the response.

- `after()` must be called while the request is being handled, and it may run before a streamed reply is finished (for example when the browser disconnects). So the chat route registers it at the start and passes `assistantSaved.promise`, which resolves once the assistant message is saved and `chat.segment` is queued.
- Each job is retried up to 3 times with backoff (500 ms, 1 s). Handlers must be idempotent:
  - `processSegment` claims a segment with one conditional update (`closed → processing`, or a stale `processing` claim), so a second run does nothing.
  - A second `chat.segment` run with nothing new to plan closes nothing and queues nothing.
  - It saves everything in one transaction; on error it releases the segment back to `closed` with `attempts + 1`.
- If the server stops before `chat.segment` runs, the next turn in that chat catches up. A segment left `closed` (server stopped, or every processing attempt failed) waits for the periodic sweep, which is not built yet. A claim older than `staleClaimMinutes` can be taken over.

## Replacing it with Inngest

Keep the names and payloads.

1. Make `enqueue` send an Inngest event with the same name:

   ```ts
   export function createRequestJobs(): Jobs {
     return {
       async enqueue(name, payload) {
         await inngest.send({ name, data: payload });
       },
     };
   }
   ```

   `runJobsAfterResponse` and `assistantSaved` then have nothing to do and can be removed.

2. Register one Inngest function per handler (TypeScript SDK v4 shape, where the trigger sits in the options). The handlers stay unchanged:

   ```ts
   inngest.createFunction(
     {
       id: 'chat-segment',
       retries: 3,
       concurrency: { limit: 1, key: 'event.data.chatId' },
       triggers: { event: 'chat.segment' },
     },
     async ({ event }) =>
       jobHandlers['chat.segment'](event.data, { attempt: 1 }),
   );
   ```

   `segment.process` gets its own function with no concurrency key, so closed segments are processed in parallel. Inngest's retries replace the in-process retry loop, and the concurrency key keeps one `chat.segment` run per chat. The advisory lock and the conditional claim still guard against overlaps. Inside a function, `jobs` is the same `enqueue`, backed by `inngest.send`.

3. Add a scheduled function (cron) that queues `chat.segment` for chats with unassigned messages, and `segment.process` for segments still `closed` with attempts left, to cover lost events and exhausted retries.
