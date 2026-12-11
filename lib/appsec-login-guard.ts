import { clearFailures, isLocked, recordFailure } from "./login-throttle"

export type LoginScope = "gros" | "tritonis-shop" | "amen-client"

type ThrottleKey = { kind: "email" | "ip"; value: string }

/** Clés de limitation propres à un espace client : un échec boutique ne bloque jamais un compte staff. */
export function scopedThrottleKeys(scope: LoginScope, email: string, ip: string): ThrottleKey[] {
  const normalizedEmail = email.trim().toLowerCase()
  const normalizedIp = ip.trim()
  return [
    { kind: "email", value: normalizedEmail ? `${scope}|${normalizedEmail}` : "" },
    { kind: "ip", value: normalizedIp ? `${scope}|${normalizedIp}` : "" },
  ]
}

export function forwardedClientIp(forwardedFor: string | null | undefined, realIp?: string | null): string {
  return (forwardedFor ?? realIp ?? "").split(",")[0]?.trim() ?? ""
}

export const LOGIN_LOCKED_MESSAGE = "Trop d'essais : réessayez dans 15 minutes."

/**
 * Exécute une vérification d'identifiants avec blocage après échecs répétés (compteurs partagés en base).
 * Base indisponible : la connexion est refusée.
 */
export async function guardedLogin<T>(
  keys: ThrottleKey[],
  verify: () => Promise<T | null>
): Promise<{ status: "ok"; value: T } | { status: "invalid" } | { status: "locked" }> {
  try {
    if (await isLocked(keys)) return { status: "locked" }
  } catch {
    return { status: "locked" }
  }
  const value = await verify()
  if (value === null) {
    await recordFailure(keys)
    return { status: "invalid" }
  }
  await clearFailures(keys)
  return { status: "ok", value }
}
