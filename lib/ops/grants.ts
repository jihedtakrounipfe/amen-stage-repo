import { prisma } from "@/lib/prisma"

/**
 * Droits particuliers d'un compte : ce qu'on permet aujourd'hui peut être retiré demain,
 * pour une période ou jusqu'à nouvel ordre, sans toucher à son rôle.
 */
export type GrantRow = { key: string; effect: string; startsAt: Date; expiresAt: Date | null }

/** Droits en vigueur maintenant : (droits des rôles + accordés) − retirés. */
export function effectiveKeys(roleKeys: string[], grants: GrantRow[], now = new Date()) {
  const live = grants.filter((grant) => grant.startsAt <= now && (!grant.expiresAt || grant.expiresAt > now))
  const denied = [...new Set(live.filter((grant) => grant.effect === "DENY").map((grant) => grant.key))]
  const keys = new Set([...roleKeys, ...live.filter((grant) => grant.effect === "GRANT").map((grant) => grant.key)])
  for (const key of denied) keys.delete(key)
  return { keys: [...keys], denied }
}

export async function applyGrants(userId: string, roleKeys: string[]) {
  const grants = await prisma.opsUserGrant
    .findMany({ where: { userId, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }, select: { key: true, effect: true, startsAt: true, expiresAt: true } })
    .catch(() => [] as GrantRow[])
  return effectiveKeys(roleKeys, grants)
}

/** Journal des actions sensibles (jamais bloquant). */
export async function audit(userId: string, action: string, target?: string | null, detail?: Record<string, unknown>) {
  await prisma.opsAudit.create({ data: { userId, action, target: target ?? null, detail: (detail ?? undefined) as object | undefined } }).catch(() => undefined)
}
