/** Préfixe interne App Router (dossier `app/cars`). */
export const CARS_ROUTE_PREFIX = "/cars"

export function normalizeHostname(hostname?: string | null) {
  return (hostname || "").split(":")[0].toLowerCase().replace(/^www\./, "")
}

export function getCarsDomain() {
  return normalizeHostname(process.env.CARS_DOMAIN || "cars.amenglobal.tn")
}

/**
 * Hôte public Amen Cars : cars.amenglobal.tn, et cars.localhost / cars.local en dev.
 * Ne matche pas amenglobal.tn (site Assistance).
 */
export function isCarsPublicHost(hostname?: string | null) {
  const host = normalizeHostname(hostname)
  if (!host) return false
  if (host === getCarsDomain()) return true
  return host === "cars.localhost" || host === "cars.local"
}

export function toCarsPublicPath(path: string, onCarsHost: boolean) {
  const normalized = path.startsWith("/") ? path : `/${path}`
  const withoutPrefix =
    normalized === CARS_ROUTE_PREFIX
      ? "/"
      : normalized.startsWith(`${CARS_ROUTE_PREFIX}/`)
        ? normalized.slice(CARS_ROUTE_PREFIX.length)
        : normalized

  if (onCarsHost) return withoutPrefix || "/"
  if (withoutPrefix === "/") return CARS_ROUTE_PREFIX
  return `${CARS_ROUTE_PREFIX}${withoutPrefix}`
}

/** Chemin visible navigateur → chemin interne `/cars/...`. */
export function toCarsInternalPath(pathname: string) {
  if (!pathname || pathname === "/") return CARS_ROUTE_PREFIX
  if (pathname === CARS_ROUTE_PREFIX || pathname.startsWith(`${CARS_ROUTE_PREFIX}/`)) {
    return pathname
  }
  return `${CARS_ROUTE_PREFIX}${pathname.startsWith("/") ? pathname : `/${pathname}`}`
}

export function isCarsRewritePassthrough(pathname: string) {
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/ops") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/dev-login") ||
    pathname.startsWith("/unauthorized") ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith(CARS_ROUTE_PREFIX)
  ) {
    return true
  }

  if (
    pathname === "/robots.txt" ||
    pathname === "/llms.txt" ||
    pathname === "/favicon.ico" ||
    pathname === "/icon" ||
    pathname === "/icon.png" ||
    /^\/google[a-f0-9]+\.html$/i.test(pathname)
  ) {
    return true
  }

  // Fichiers statiques servis depuis /public (images, polices, etc.).
  return /\.[a-z0-9]+$/i.test(pathname)
}
