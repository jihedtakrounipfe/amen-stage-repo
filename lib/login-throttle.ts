/**
 * Protection contre les essais de mots de passe à répétition.
 * Les compteurs sont en base (et non en mémoire) : ils valent pour tous les serveurs Vercel.
 * - 5 échecs en 15 minutes sur un même e-mail → compte bloqué 15 minutes ;
 * - 20 échecs en 15 minutes depuis une même adresse IP → adresse bloquée 15 minutes.
 */
const WINDOW_MS = 15 * 60_000
const LOCK_MS = 15 * 60_000
const LIMITS = { email: 5, ip: 20 } as const

function getPrisma() {
  return require("./prisma").prisma
}

type Key = { kind: keyof typeof LIMITS; value: string }

const keyOf = (key: Key) => `${key.kind}:${key.value.trim().toLowerCase()}`.slice(0, 191)

/** Vrai si l'une des clés est bloquée en ce moment. */
export async function isLocked(keys: Key[]) {
  try {
    const rows = await getPrisma().loginThrottle.findMany({ where: { key: { in: keys.filter((key) => key.value).map(keyOf) } } })
    return rows.some((row: { lockedUntil: Date | null }) => row.lockedUntil && row.lockedUntil.getTime() > Date.now())
  } catch {
    // Table absente ou base indisponible : on ne bloque pas la connexion.
    return false
  }
}

export async function recordFailure(keys: Key[]) {
  const now = new Date()
  for (const key of keys) {
    if (!key.value) continue
    const id = keyOf(key)
    try {
      const prisma = getPrisma()
      const row = await prisma.loginThrottle.findUnique({ where: { key: id } })
      const fresh = !row || now.getTime() - row.firstAt.getTime() > WINDOW_MS
      const failures = fresh ? 1 : row.failures + 1
      const lockedUntil = failures >= LIMITS[key.kind] ? new Date(now.getTime() + LOCK_MS) : null
      await prisma.loginThrottle.upsert({
        where: { key: id },
        update: { failures, firstAt: fresh ? now : row.firstAt, lockedUntil },
        create: { key: id, failures, firstAt: now, lockedUntil },
      })
    } catch {
      // ignoré : la protection ne doit jamais empêcher de se connecter
    }
  }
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
  const header = request?.headers?.get?.("x-forwarded-for") ?? request?.headers?.get?.("x-real-ip") ?? ""
  return header.split(",")[0]?.trim() ?? ""
}
