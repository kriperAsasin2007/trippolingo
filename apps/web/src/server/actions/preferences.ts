'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { ok } from '@/lib/action-result';
import type { PreferencesDto } from '@/lib/dto';
import { LANGUAGES } from '@/lib/languages';
import { db } from '@/server/db';
import { userPreferences } from '@/server/db/schema';
import { authedAction } from '@/server/dal';

const updatePreferenceSchema = z
  .object({
    nativeLanguage: z.enum(LANGUAGES).optional(),
    targetLanguage: z.enum(LANGUAGES).optional(),
  })
  .strict()
  .refine((value) => value.nativeLanguage || value.targetLanguage, {
    message: 'Nothing to update.',
  });

export const updatePreferences = authedAction(
  updatePreferenceSchema,
  async (input, { userId }) => {
    const [row] = await db
      .insert(userPreferences)
      .values({ userId, ...input })
      .onConflictDoUpdate({ target: userPreferences.userId, set: input })
      .returning({
        nativeLanguage: userPreferences.nativeLanguage,
        targetLanguage: userPreferences.targetLanguage,
      });
    revalidatePath('/', 'layout');
    return ok<PreferencesDto>(row);
  },
);
