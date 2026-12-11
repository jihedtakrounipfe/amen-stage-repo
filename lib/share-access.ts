import { safeEqual } from "./dev-gate"

export const SHARE_UNLOCK_MAX_AGE_SECONDS = 15 * 60

export function passwordFromJsonBody(body: unknown): string {
  if (!body || typeof body !== "object") return ""
  const password = (body as { password?: unknown }).password
  return typeof password === "string" ? password : ""
}

export function shareUnlockCookieName(token: string): string {
  let hash = 5381
  for (const char of token) hash = Math.imul(hash, 33) ^ char.charCodeAt(0)
  return `su_${(hash >>> 0).toString(16)}`
}

export type ShareUnlockOptions = {
  /** Empreinte du mot de passe enregistré : la changer révoque les cookies déjà émis. */
  binding?: string | null
  now?: number
}

async function shareUnlockSignature(publicToken: string, secret: string, expiresAt: number, binding: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  )
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`share:${publicToken}:${expiresAt}:${binding}`)
  )
  return Buffer.from(signature).toString("base64url")
}

export async function shareUnlockToken(
  publicToken: string,
  secret: string,
  options: ShareUnlockOptions = {}
): Promise<string | null> {
  if (secret.trim().length < 16) return null
  const expiresAt = Math.floor((options.now ?? Date.now()) / 1000) + SHARE_UNLOCK_MAX_AGE_SECONDS
  const signature = await shareUnlockSignature(publicToken, secret, expiresAt, options.binding ?? "")
  return `${expiresAt}.${signature}`
}

export async function shareCookieUnlocks(
  publicToken: string,
  cookie: string | undefined,
  secret: string,
  options: ShareUnlockOptions = {}
): Promise<boolean> {
  if (!cookie || secret.trim().length < 16) return false
  const match = /^(\d{1,12})\.([A-Za-z0-9_-]{20,100})$/.exec(cookie)
  if (!match) return false
  const expiresAt = Number(match[1])
  const nowSeconds = Math.floor((options.now ?? Date.now()) / 1000)
  if (expiresAt <= nowSeconds || expiresAt > nowSeconds + SHARE_UNLOCK_MAX_AGE_SECONDS) return false
  const expected = await shareUnlockSignature(publicToken, secret, expiresAt, options.binding ?? "")
  return safeEqual(match[2], expected)
}

export function safeShareFailure(): string {
  return "Accès refusé"
}

export function sharePageModel(share: {
  publicToken: string
  expiresAt?: Date | string | null
  downloadLimit?: number | null
  downloadCount?: number | null
  password?: string | null
  document?: { name?: string | null; mimeType?: string | null; url?: string | null } | null
}) {
  return {
    publicToken: share.publicToken,
    expiresAt: share.expiresAt ? new Date(share.expiresAt).toISOString() : null,
    downloadLimit: share.downloadLimit ?? null,
    downloadCount: share.downloadCount ?? 0,
    document: {
      name: share.document?.name || "document",
      mimeType: share.document?.mimeType ?? null,
    },
  }
}
