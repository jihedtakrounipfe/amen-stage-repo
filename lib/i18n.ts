import { Prisma } from '@prisma/client'

/**
 * Type pour les textes multilingues
 */
export type MultilingualText = {
  fr: string
  en: string
  ar: string
}

/**
 * Récupère le texte localisé depuis un objet JSON multilingue
 * @param text - Objet JSON multilingue ou null
 * @param locale - Locale demandée ('fr', 'en', 'ar')
 * @param fallback - Texte de secours si aucune traduction n'est disponible
 * @returns Texte localisé
 */
export function getLocalizedText(
  text: Prisma.JsonValue | null | undefined,
  locale: string,
  fallback: string = ''
): string {
  if (!text) return fallback

  // Si c'est déjà une string (compatibilité ascendante avec anciennes données)
  if (typeof text === 'string') {
    return text || fallback
  }

  // Si c'est un objet avec les clés de langue
  if (typeof text === 'object' && text !== null && !Array.isArray(text)) {
    const multilingual = text as Partial<MultilingualText>
    
    // Essayer la locale demandée
    if (multilingual[locale as keyof MultilingualText]) {
      return multilingual[locale as keyof MultilingualText] || fallback
    }
    
    // Fallback sur français
    if (multilingual.fr) {
      return multilingual.fr
    }
    
    // Fallback sur anglais
    if (multilingual.en) {
      return multilingual.en
    }
    
    // Fallback sur arabe
    if (multilingual.ar) {
      return multilingual.ar
    }
  }

  return fallback
}

/**
 * Crée un objet multilingue à partir de textes
 * @param fr - Texte français (obligatoire)
 * @param en - Texte anglais (optionnel, utilise fr si non fourni)
 * @param ar - Texte arabe (optionnel, utilise fr si non fourni)
 * @returns Objet multilingue
 */
export function createMultilingualText(
  fr: string,
  en?: string,
  ar?: string
): MultilingualText {
  return {
    fr: fr || '',
    en: en || fr || '',
    ar: ar || fr || '',
  }
}

/**
 * Vérifie si un objet JSON est un texte multilingue valide
 */
export function isMultilingualText(value: Prisma.JsonValue): value is MultilingualText {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false
  }

  const obj = value as Record<string, unknown>
  return (
    typeof obj.fr === 'string' &&
    typeof obj.en === 'string' &&
    typeof obj.ar === 'string'
  )
}

/**
 * Convertit une string en objet multilingue (pour migration)
 */
export function stringToMultilingualText(text: string | null | undefined): MultilingualText {
  const value = text || ''
  return {
    fr: value,
    en: value,
    ar: value,
  }
}






