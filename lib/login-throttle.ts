/**
 * Protection contre les essais de mots de passe à répétition.
 * Les compteurs sont en base (et non en mémoire) : ils valent pour tous les serveurs Vercel.
 * - 5 échecs en 15 minutes sur un même e-mail → compte bloqué 15 minutes ;
 * - 20 échecs en 15 minutes depuis une même adresse IP → adresse bloquée 15 minutes.
 */
import { requestIp } from "./security-events"

export const LOGIN_WINDOW_MS = 15 * 60_000
export const LOGIN_LOCK_MS = 15 * 60_000
export const LOGIN_LIMITS = { email: 5, ip: 20 } as const

const WINDOW_MS = LOGIN_WINDOW_MS
const LOCK_MS = LOGIN_LOCK_MS
const LIMITS = LOGIN_LIMITS

function getPrisma() {
  return require("./prisma").prisma
}

type Key = { kind: keyof typeof LIMITS; value: string }

export type ThrottleSnapshot = { failures: number; firstAt: Date; lockedUntil: Date | null }

export class LockoutUnavailable extends Error {
  constructor() {
    super("lockout-unavailable")
    this.name = "LockoutUnavailable"
  }
}

export type ThrottleReadStore = {
  read(keys: string[]): Promise<Array<{ lockedUntil: Date | null }>>
}

const keyOf = (key: Key) => `${key.kind}:${key.value.trim().toLowerCase()}`.slice(0, 191)

export function nextFailure(existing: ThrottleSnapshot | null, now: Date, limit: number): ThrottleSnapshot {
  const fresh = !existing || now.getTime() - existing.firstAt.getTime() > WINDOW_MS
  const failures = fresh ? 1 : existing.failures + 1
  return {
    failures,
    firstAt: fresh || !existing ? now : existing.firstAt,
    lockedUntil: failures >= limit ? new Date(now.getTime() + LOCK_MS) : null,
  }
}

export function snapshotLocked(row: { lockedUntil: Date | null } | null, now = new Date()) {
  return Boolean(row?.lockedUntil && row.lockedUntil.getTime() > now.getTime())
}

/** Vrai si l'une des clés est bloquée. Une base illisible refuse la connexion. */
export async function isLocked(keys: Key[], store?: ThrottleReadStore) {
  try {
    const rows = store
      ? await store.read(keys.filter((key) => key.value).map(keyOf))
      : await getPrisma().loginThrottle.findMany({ where: { key: { in: keys.filter((key) => key.value).map(keyOf) } } })
    return rows.some((row: { lockedUntil: Date | null }) => snapshotLocked(row))
  } catch (error) {
    if (error instanceof LockoutUnavailable) throw error
    throw new LockoutUnavailable()
  }
}

/** Vrai si cet échec vient de poser le verrou (pour journaliser une seule fois). */
export function lockTransition(existing: ThrottleSnapshot | null, next: ThrottleSnapshot, now = new Date()) {
  return Boolean(next.lockedUntil) && !snapshotLocked(existing, now)
}

export type ThrottleHooks = {
  onLocked?: (kind: Key["kind"], failures: number) => void
}

/** Enregistre un échec. Retourne false si le compteur n'a pas pu être écrit. */
export async function recordFailure(keys: Key[], hooks?: ThrottleHooks) {
  const now = new Date()
  for (const key of keys) {
    if (!key.value) continue
    const id = keyOf(key)
    try {
      const prisma = getPrisma()
      const row = await prisma.loginThrottle.findUnique({ where: { key: id } })
      const next = nextFailure(row, now, LIMITS[key.kind])
      if (hooks?.onLocked && lockTransition(row, next, now)) {
        try {
          hooks.onLocked(key.kind, next.failures)
        } catch {
          // journalisation best effort
        }
      }
      await prisma.loginThrottle.upsert({
        where: { key: id },
        update: next,
        create: { key: id, ...next },
      })
    } catch {
      return false
    }
  }
  return true
}

export async function clearFailures(keys: Key[]) {
  try {
    await getPrisma().loginThrottle.deleteMany({ where: { key: { in: keys.filter((key) => key.value).map(keyOf) } } })
  } catch {
    // ignoré
  }
}

/** Adresse IP du client derrière Vercel. */
export function clientIp(request?: Request | null) {
  return requestIp(request)
}
