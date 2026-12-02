export const locales = ['fr', 'en', 'ar'] as const
export const defaultLocale = 'fr' as const

export type Locale = (typeof locales)[number]

export const localeNames: Record<Locale, string> = {
  fr: 'Français',
  en: 'English',
  ar: 'العربية',
}

/** Codes langue ISO (FR / EN / AR) — les drapeaux emoji s’affichent en codes pays sur Windows (GB, TN). */
export const localeFlags: Record<Locale, string> = {
  fr: 'FR',
  en: 'EN',
  ar: 'AR',
}






