/** Codes origine Asie pour filtres catalogue */
export const ASIA_ORIGIN_CODES = ["CN", "JP", "KR"] as const
export type AsiaOriginCode = (typeof ASIA_ORIGIN_CODES)[number]

const ORIGIN_ALIASES: Record<AsiaOriginCode, string[]> = {
  CN: ["cn", "china", "chine", "prc", "中国"],
  JP: ["jp", "japan", "japon", "日本"],
  KR: ["kr", "korea", "corée", "coree", "south korea", "république de corée", "한국"],
}

export function normalizeOriginCode(value?: string | null): AsiaOriginCode | null {
  if (!value) return null
  const v = value.trim().toLowerCase()
  for (const code of ASIA_ORIGIN_CODES) {
    if (ORIGIN_ALIASES[code].includes(v) || v === code.toLowerCase()) return code
  }
  return null
}

export function matchesOriginFilter(
  countryOfOrigin: string | null | undefined,
  filterCode: string | undefined
): boolean {
  if (!filterCode || filterCode === "all") return true
  const code = filterCode.toUpperCase() as AsiaOriginCode
  if (!ASIA_ORIGIN_CODES.includes(code)) return true
  const normalized = normalizeOriginCode(countryOfOrigin)
  if (normalized) return normalized === code
  // fallback: substring match on aliases
  const raw = (countryOfOrigin || "").toLowerCase()
  return ORIGIN_ALIASES[code].some((alias) => raw.includes(alias))
}
