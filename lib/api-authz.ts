export type ApiSessionUser = { id: string; role?: string | null }

export type ApiDecision = "allow" | "unauthenticated" | "forbidden"

const STAFF_ROLES = new Set(["ADMIN", "AGENT"])

export function isStaffRole(role: string | null | undefined): boolean {
  return typeof role === "string" && STAFF_ROLES.has(role)
}

/**
 * Même frontière que le middleware pour /admin : les routes API du back-office
 * ne sont pas couvertes par le middleware, elles doivent refaire ce contrôle.
 * `permitted` vaut undefined quand aucune permission fine n'est demandée.
 */
export function apiAccessDecision(input: {
  user: ApiSessionUser | null
  staffOnly: boolean
  permitted?: boolean
}): ApiDecision {
  if (!input.user?.id) return "unauthenticated"
  if (input.staffOnly && !isStaffRole(input.user.role)) return "forbidden"
  if (input.permitted === false) return "forbidden"
  return "allow"
}

export function apiDecisionStatus(decision: Exclude<ApiDecision, "allow">): 401 | 403 {
  return decision === "unauthenticated" ? 401 : 403
}

export function apiDecisionMessage(decision: Exclude<ApiDecision, "allow">): string {
  return decision === "unauthenticated" ? "Non authentifié" : "Accès refusé"
}

export type RbacRoleTarget = { businessUnit: string | null; isSystem: boolean }

/**
 * Un rôle d'une unité se gère depuis cette unité. Les rôles globaux ou système
 * (super_admin, staff) couvrent toutes les unités : seule la Direction (ADMIN) y touche.
 */
export function canManageRole(input: {
  actorRole: string | null | undefined
  businessUnit: string
  role: RbacRoleTarget | null
}): boolean {
  if (!input.role) return false
  if (input.role.businessUnit === null || input.role.isSystem) return input.actorRole === "ADMIN"
  return input.role.businessUnit === input.businessUnit
}

export function assignableRoleIds(input: {
  actorRole: string | null | undefined
  businessUnit: string
  requested: string[]
  roles: Array<RbacRoleTarget & { id: string }>
}): { allowed: string[]; refused: string[] } {
  const byId = new Map(input.roles.map((role) => [role.id, role]))
  const allowed: string[] = []
  const refused: string[] = []
  for (const id of new Set(input.requested)) {
    const role = byId.get(id) ?? null
    if (canManageRole({ actorRole: input.actorRole, businessUnit: input.businessUnit, role })) allowed.push(id)
    else refused.push(id)
  }
  return { allowed, refused }
}

export function permissionsOfUnit(input: {
  businessUnit: string
  requested: string[]
  permissions: Array<{ id: string; businessUnit: string }>
}): { allowed: string[]; refused: string[] } {
  const byId = new Map(input.permissions.map((permission) => [permission.id, permission.businessUnit]))
  const allowed: string[] = []
  const refused: string[] = []
  for (const id of new Set(input.requested)) {
    if (byId.get(id) === input.businessUnit) allowed.push(id)
    else refused.push(id)
  }
  return { allowed, refused }
}

/** Préfixe d'unité pour les clés de permission (`amen:`, `trading:`). */
export function permissionUnitPrefix(businessUnit: string): string {
  return `${String(businessUnit).trim().toLowerCase()}:`
}

/** La clé appartient à l'unité (préfixe `${buKey}:`), sans accepter de clé cross-unit. */
export function isPermissionKeyForUnit(key: string, businessUnit: string): boolean {
  const normalized = String(key).trim().toLowerCase()
  const prefix = permissionUnitPrefix(businessUnit)
  return Boolean(prefix.length > 1 && normalized.startsWith(prefix) && normalized.length > prefix.length)
}

/**
 * Résout et valide la clé à la création : force le préfixe `${buKey}:`,
 * refuse toute clé d'une autre unité ou mal formée.
 */
export function resolvePermissionKey(input: {
  businessUnit: string
  key?: string | null
  module: string
  action: string
}): { ok: true; key: string } | { ok: false; error: string } {
  const buKey = String(input.businessUnit).trim().toLowerCase()
  if (!buKey || !/^[a-z0-9_]+$/.test(buKey)) {
    return { ok: false, error: "Unité métier invalide" }
  }
  const prefix = `${buKey}:`
  const fallback = `${prefix}${String(input.module).toLowerCase()}:${String(input.action).toLowerCase()}`
  const key = (input.key?.trim() || fallback).toLowerCase()
  if (!key.startsWith(prefix)) {
    return { ok: false, error: `La clé doit commencer par « ${prefix} » (pas de clé cross-unit).` }
  }
  if (!/^[a-z0-9]+(?::[a-z0-9_]+)+$/.test(key)) {
    return { ok: false, error: "Clé de permission invalide" }
  }
  if (!isPermissionKeyForUnit(key, buKey)) {
    return { ok: false, error: `La clé doit commencer par « ${prefix} » (pas de clé cross-unit).` }
  }
  return { ok: true, key }
}

/** Même règle que les comptes Ops : un compte Direction n'est créé, promu, modifié ou supprimé que par la Direction. */
export function canManageAccount(input: {
  actorRole: string | null | undefined
  targetRole?: string | null
  requestedRole?: string | null
}): boolean {
  const touchesAdmin = input.targetRole === "ADMIN" || input.requestedRole === "ADMIN"
  return !touchesAdmin || input.actorRole === "ADMIN"
}
