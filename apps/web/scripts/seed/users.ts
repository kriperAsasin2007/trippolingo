import { eq } from 'drizzle-orm';
import { auth } from '../../src/server/auth';
import { db } from '../../src/server/db';
import { user, userPreferences } from '../../src/server/db/schema';
import { SEED_USERS, type SeedUser } from './data/users';

async function seedUser(seed: SeedUser) {
  const [existing] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, seed.email))
    .limit(1);

  const userId =
    existing?.id ??
    (
      await auth.api.signUpEmail({
        body: { name: seed.name, email: seed.email, password: seed.password },
      })
    ).user.id;

  const preferences = {
    nativeLanguage: seed.nativeLanguage,
    targetLanguage: seed.targetLanguage,
  };
  await db
    .insert(userPreferences)
    .values({ userId, ...preferences })
    .onConflictDoUpdate({ target: userPreferences.userId, set: preferences });

  return existing ? 'updated' : 'created';
}

export async function seedUsers() {
  for (const seed of SEED_USERS) {
    const outcome = await seedUser(seed);
    console.log(`  user ${seed.email}: ${outcome}`);
  }
}
