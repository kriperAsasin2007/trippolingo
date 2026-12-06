import 'server-only';
import { eq } from 'drizzle-orm';
import { cache } from 'react';
import { DEFAULT_PREFERENCES, type PreferencesDto } from '@/lib/dto';
import { db } from '@/server/db';
import { userPreferences } from '@/server/db/schema';
import { requirePageSession } from '@/server/dal';

export const getMyPreferences = cache(async (): Promise<PreferencesDto> => {
  const session = await requirePageSession();
  const [row] = await db
    .select({
      nativeLanguage: userPreferences.nativeLanguage,
      targetLanguage: userPreferences.targetLanguage,
    })
    .from(userPreferences)
    .where(eq(userPreferences.userId, session.user.id))
    .limit(1);
  return row ?? DEFAULT_PREFERENCES;
});
