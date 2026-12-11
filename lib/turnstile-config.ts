/**
 * Cloudflare Turnstile keys.
 * On localhost, use official dummy keys so local HTTP works without
 * Cloudflare proxy / pre-clearance (/cdn-cgi on localhost fails with SSL errors).
 * @see https://developers.cloudflare.com/turnstile/troubleshooting/testing/
 */

export const TURNSTILE_TEST_SITE_KEY = "1x00000000000000000000AA"
export const TURNSTILE_TEST_SECRET_KEY = "1x0000000000000000000000000000000AA"

export function isLocalHostname(hostname?: string | null): boolean {
  if (!hostname) return false
  const host = hostname.split(":")[0]?.toLowerCase()
  return host === "localhost" || host === "127.0.0.1" || host === "::1" || host.endsWith(".localhost")
}

export function getTurnstileSiteKey(hostname?: string | null): string | undefined {
  if (isLocalHostname(hostname) && process.env.NODE_ENV !== "production") return TURNSTILE_TEST_SITE_KEY
  return process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined
}

export function getTurnstileSecretKey(hostname?: string | null): string | undefined {
  if (isLocalHostname(hostname) && process.env.NODE_ENV !== "production") return TURNSTILE_TEST_SECRET_KEY
  return process.env.TURNSTILE_SECRET_KEY || undefined
}
