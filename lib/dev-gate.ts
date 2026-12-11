export const DEV_GATE_COOKIE = "dev-auth"
export const DEV_GATE_MIN_LENGTH = 12
export const DEV_GATE_MAX_AGE_SECONDS = 60 * 60 * 24 * 7

const PURPOSE = "dev-gate-v1"

export type DevGatePassword = { ok: true; password: string } | { ok: false }

export function readDevGatePassword(value: string | undefined): DevGatePassword {
  if (typeof value !== "string") return { ok: false }
  if (value.length < DEV_GATE_MIN_LENGTH) return { ok: false }
  if (value.trim() !== value) return { ok: false }
  return { ok: true, password: value }
}

export function devGateCookieOptions(secure: boolean) {
  return {
    httpOnly: true as const,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: DEV_GATE_MAX_AGE_SECONDS,
  }
}

function bytesToHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("")
}

async function hmac(value: string): Promise<string> {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(value),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  )
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(PURPOSE))
  return bytesToHex(signature)
}

export function safeEqual(left: string, right: string): boolean {
  const encoder = new TextEncoder()
  const a = encoder.encode(left)
  const b = encoder.encode(right)
  const length = Math.max(a.length, b.length)
  let diff = a.length ^ b.length
  for (let index = 0; index < length; index += 1) {
    diff |= (a[index] ?? 0) ^ (b[index] ?? 0)
  }
  return diff === 0
}

export async function devGateCookieValue(password: string): Promise<string> {
  return hmac(password)
}

export async function devGatePasswordMatches(given: string, expected: string): Promise<boolean> {
  return safeEqual(await hmac(given), await hmac(expected))
}
