export type BrandKey = "trading"

/** Nom commercial affiché (site, logo, WhatsApp, catalogue) */
const DEFAULT_DISPLAY_NAME = "Tritonis Motors"
/** Raison sociale pour factures, contrats, PDF légaux */
const DEFAULT_LEGAL_NAME = "Tritonis Global Trading"

export function getCompanyName(brand: BrandKey): string {
  if (brand === "trading") {
    return (
      process.env.NEXT_PUBLIC_TRADING_COMPANY_NAME ||
      process.env.TRADING_COMPANY_NAME ||
      DEFAULT_DISPLAY_NAME
    ).trim()
  }
  return DEFAULT_DISPLAY_NAME
}

export function getLegalName(brand: BrandKey): string {
  if (brand === "trading") {
    return (
      process.env.NEXT_PUBLIC_TRADING_LEGAL_NAME ||
      process.env.TRADING_LEGAL_NAME ||
      DEFAULT_LEGAL_NAME
    ).trim()
  }
  return DEFAULT_LEGAL_NAME
}

export function getBrandNames(brand: BrandKey): {
  displayName: string
  legalName: string
} {
  return {
    displayName: getCompanyName(brand),
    legalName: getLegalName(brand),
  }
}

/** Nom légal pour factures / PDF — settings d'abord, sinon env / défaut */
export function resolveExportCompanyName(
  exportCompanyName?: string | null
): string {
  const trimmed = exportCompanyName?.trim()
  return trimmed || getLegalName("trading")
}

/**
 * Helper for legacy content still containing hardcoded company names in free-text.
 * Prefer message placeholders for new strings.
 */
export function replaceCompanyName(text: string, companyName: string): string {
  if (!text) return text
  return text.replace(
    /Trading campany|Trading Campany|Trading Company/g,
    companyName
  )
}
