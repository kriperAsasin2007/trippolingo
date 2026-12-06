import type { Language } from '../../../src/lib/languages';

export type SeedUser = {
  name: string;
  email: string;
  password: string;
  nativeLanguage: Language;
  targetLanguage: Language;
};

export const SEED_USERS: readonly SeedUser[] = [
  {
    name: 'Demo Learner',
    email: 'demo@trippolingo.test',
    password: 'demo-password-123',
    nativeLanguage: 'en',
    targetLanguage: 'it',
  },
  {
    name: 'Ukrainian Learner',
    email: 'uk-learner@trippolingo.test',
    password: 'demo-password-123',
    nativeLanguage: 'uk',
    targetLanguage: 'es',
  },
];
