export const OPS_ROUTE_PREFIX = "/ops"

export function normalizeOpsHostname(hostname?: string | null) {
  return (hostname || "").split(":")[0].toLowerCase().replace(/^www\./, "")
}

export function getOpsDomain() {
  return normalizeOpsHostname(process.env.OPS_DOMAIN || "app.amenglobal.tn")
}

export function isOpsPublicHost(hostname?: string | null) {
  const host = normalizeOpsHostname(hostname)
  if (!host) return false
  if (host === getOpsDomain()) return true
  return host === "app.localhost" || host === "app.local"
}

export function toOpsInternalPath(pathname: string) {
  if (!pathname || pathname === "/") return OPS_ROUTE_PREFIX
  if (pathname === OPS_ROUTE_PREFIX || pathname.startsWith(`${OPS_ROUTE_PREFIX}/`)) return pathname
  return `${OPS_ROUTE_PREFIX}${pathname.startsWith("/") ? pathname : `/${pathname}`}`
}

export function isOpsRewritePassthrough(pathname: string) {
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/dev-login") ||
    pathname === "/ops-sw" ||
    pathname.startsWith("/unauthorized") ||
    pathname === "/favicon.ico" ||
    pathname === "/icon" ||
    pathname === "/icon.png"
  ) {
    return true
  }
  return /\.[a-z0-9]+$/i.test(pathname)
}

/** Lien interne : `/terrain` sur le sous-domaine, `/ops/terrain` ailleurs. */
export function opsHref(path: string, onOpsHost: boolean) {
  const normalized = path.startsWith("/") ? path : `/${path}`
  if (onOpsHost) return normalized
  if (normalized === "/") return OPS_ROUTE_PREFIX
  return `${OPS_ROUTE_PREFIX}${normalized}`
}
