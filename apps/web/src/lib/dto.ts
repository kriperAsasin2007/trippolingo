import type { Language } from './languages';

export type UserDto = {
  name: string;
  email: string;
  image: string | null;
};

export type PreferencesDto = {
  nativeLanguage: Language;
  targetLanguage: Language;
};

export const DEFAULT_PREFERENCES: PreferencesDto = {
  nativeLanguage: 'en',
  targetLanguage: 'it',
};
