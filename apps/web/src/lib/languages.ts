export const LANGUAGES = ['en', 'it', 'es', 'fr', 'de', 'pt', 'uk'] as const;

export type Language = (typeof LANGUAGES)[number];

export const LANGUAGE_LABELS: Record<Language, string> = {
  en: 'English',
  it: 'Italiano',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  pt: 'Português',
  uk: 'Українська',
};
