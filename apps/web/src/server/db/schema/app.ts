import { date, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import type { Language } from '../../../lib/languages';
import { user } from './auth';

export const userPreferences = pgTable('user_preferences', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  nativeLanguage: text('native_language')
    .$type<Language>()
    .notNull()
    .default('en'),
  targetLanguage: text('target_language')
    .$type<Language>()
    .notNull()
    .default('it'),
  updatedAt: timestamp('updated_at')
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const userStats = pgTable('user_stats', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  currentStreak: integer('current_streak').notNull().default(0),
  longestStreak: integer('longest_streak').notNull().default(0),
  lastPracticeDate: date('last_practice_date'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});
