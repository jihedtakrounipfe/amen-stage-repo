import { prisma } from "@/lib/prisma"
import type { OpsContext } from "@/lib/ops/context"
import { OPS_PERMISSIONS, OWNER_ONLY_KEYS } from "@/lib/ops/permission-catalog"
import { applyGrants } from "@/lib/ops/grants"

/**
 * Garde-fous contre l'escalade de droits : on ne donne jamais un droit qu'on n'a pas,
 * on ne touche pas au compte de quelqu'un qui a plus de droits que soi, on ne s'en donne pas à soi-même.
 */

const label = (key: string) => OPS_PERMISSIONS.find((item) => item.key === key)?.label ?? key

/** Vrai si le compte peut donner ce droit (il l'a lui-même ; l'espace associés seulement par un propriétaire). */
export function canGive(ctx: Pick<OpsContext, "role" | "keys" | "denied">, key: string) {
  if (ctx.denied.includes(key)) return false
  if (OWNER_ONLY_KEYS.includes(key)) return ctx.keys.includes(key)
  return ctx.role === "ADMIN" || ctx.keys.includes(key)
}

export function assertCanGive(ctx: Pick<OpsContext, "role" | "keys" | "denied">, keys: string[]) {
  const missing = [...new Set(keys)].filter((key) => key.startsWith("amen:ops:") && !canGive(ctx, key))
  if (missing.length) throw new Error(`Vous ne pouvez pas donner un droit que vous n’avez pas : ${missing.map(label).join(", ")}`)
}

export async function roleKeys(roleIds: string[]) {
  if (!roleIds.length) return []
  const rows = await prisma.rolePermission.findMany({ where: { roleId: { in: roleIds } }, select: { permission: { select: { key: true } } } })
  return [...new Set(rows.map((row) => row.permission.key))]
}

/** Droits actuels d'un autre compte (rôles + droits particuliers). */
export async function userKeys(userId: string) {
  const links = await prisma.userRoleLink.findMany({ where: { userId }, select: { roleId: true } })
  const { keys } = await applyGrants(userId, await roleKeys(links.map((link) => link.roleId)))
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } })
  return { keys, isAdmin: user?.role === "ADMIN" }
}

/** On ne modifie pas les droits de soi-même, ni ceux d'un compte qui a des droits qu'on n'a pas. */
export async function assertCanManage(ctx: OpsContext, userId: string) {
  if (userId === ctx.userId && ctx.role !== "ADMIN") throw new Error("Vous ne pouvez pas modifier vos propres droits : demandez à la direction")
  if (userId === ctx.userId) return
  const target = await userKeys(userId)
  if (target.isAdmin && ctx.role !== "ADMIN") throw new Error("Seule la Direction peut modifier les droits d’un compte Direction")
  const above = target.keys.filter((key) => key.startsWith("amen:ops:") && !canGive(ctx, key))
  if (above.length) throw new Error(`Ce compte a des droits que vous n’avez pas (${above.slice(0, 3).map(label).join(", ")}) : seule une personne au-dessus peut le modifier`)
}
