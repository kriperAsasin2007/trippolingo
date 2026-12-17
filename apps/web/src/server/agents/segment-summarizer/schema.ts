import { z } from 'zod';

export function segmentSplitSchema(messageCount: number) {
  return z.object({
    parts: z
      .array(
        z.object({
          startIndex: z
            .number()
            .int()
            .min(0)
            .max(messageCount - 1)
            .describe(
              'Index of the first message of this part. The first part starts at 0; each next part starts after the previous one.',
            ),
          title: z
            .string()
            .min(1)
            .max(80)
            .describe('Short topic title, at most 8 words.'),
          summary: z
            .string()
            .min(1)
            .max(1500)
            .describe(
              'Third-person summary that keeps who said what (learner vs tutor), when, mistakes, corrections and decisions.',
            ),
        }),
      )
      .min(1)
      .max(6)
      .refine((parts) => parts[0]?.startIndex === 0, {
        message: 'The first part must start at index 0.',
      })
      .refine(
        (parts) =>
          parts.every(
            (part, index) =>
              index === 0 ||
              part.startIndex > (parts[index - 1]?.startIndex ?? 0),
          ),
        { message: 'startIndex must increase from part to part.' },
      ),
  });
}

export type SegmentSplit = z.infer<ReturnType<typeof segmentSplitSchema>>;
