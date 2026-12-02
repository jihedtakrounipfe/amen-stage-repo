/** Hosts historiques du portail public Tritonis.ca, désormais hors du projet actif. */
export const TRITONIS_PORTAL_PROD_HOST = "tritonis.ca"

/** Ancien hôte du portail (redirigé vers l'apex à l'époque). */
export const TRITONIS_PORTAL_LEGACY_HOST = "portal.tritonis.ca"

export function normalizeTritonisPortalHostname(hostname?: string | null) {
  return (hostname || "").split(":")[0].toLowerCase().replace(/^www\./, "")
}

export function getTritonisPortalDomain() {
  return TRITONIS_PORTAL_PROD_HOST
}

export function isTritonisPortalPublicHost(hostname?: string | null) {
  const host = normalizeTritonisPortalHostname(hostname)
  return host === TRITONIS_PORTAL_PROD_HOST
}

export function isTritonisPortalLegacyHost(hostname?: string | null) {
  const host = normalizeTritonisPortalHostname(hostname)
  return host === TRITONIS_PORTAL_LEGACY_HOST
}

/** Ancien chemin de prévisualisation du portail : /tritonis (pas /tritonis-shop). */
export function isTritonisPortalPath(pathname: string) {
  return pathname === "/tritonis" || pathname === "/tritonis/"
}
