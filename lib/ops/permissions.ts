import { prisma } from "@/lib/prisma"
import { BusinessUnit, PermissionModule } from "@prisma/client"
import { OPS_PERMISSIONS, OPS_ROLE_TEMPLATES, OWNER_ONLY_KEYS } from "@/lib/ops/permission-catalog"
import { OPS_PAGES, PAGE_PERMISSIONS } from "@/lib/ops/pages"

/** Droits métier qui donnaient déjà une page (toutes ses adresses). */
function OPS_PAGES_LEGACY(key: string) {
  return OPS_PAGES.filter((page) => page.key === key).flatMap((page) => page.legacy)
}

export { OPS_PERMISSIONS, OPS_ROLE_TEMPLATES }

let ensured = false

export async function ensureOpsPermissions() {
  if (ensured) return
  try {
    const known = new Set((await prisma.permission.findMany({ where: { key: { in: OPS_PERMISSIONS.map((item) => item.key) } }, select: { key: true } })).map((row) => row.key))
    for (const perm of OPS_PERMISSIONS) {
      await prisma.permission.upsert({
        where: { key: perm.key },
        update: { label: perm.label },
        create: {
          key: perm.key,
          label: perm.label,
          businessUnit: BusinessUnit.AMEN,
          module: PermissionModule.OPS,
          action: perm.action,
        },
      })
    }

    // Nouveaux droits : on les donne une fois aux profils qui voyaient déjà ces informations,
    // pour que personne ne perde un accès en silence. Ensuite, la direction les ajuste dans « Rôles & droits ».
    const carryOver: Record<string, string[]> = {
      "amen:ops:costs": ["amen:ops:finance", "amen:ops:insights", "amen:ops:objectives", "amen:ops:purchases", "amen:ops:stock"],
      "amen:ops:stock-all": ["amen:ops:stock"],
      "amen:ops:sell-delivery": ["amen:ops:sell"],
      "amen:ops:sell-invoice": ["amen:ops:sell"],
      "amen:ops:sell-credit": ["amen:ops:sell"],
      "amen:ops:sell-check": ["amen:ops:sell"],
      "amen:ops:sell-transfer": ["amen:ops:sell"],
      "amen:ops:shop": ["amen:ops:sell"],
      // Tickets : seulement ceux qui tiennent une caisse magasin.
      "amen:ops:sell-ticket": ["amen:ops:shop"],
      // Modifier les prix : seulement les profils d'encadrement au départ.
      "amen:ops:sell-price": ["amen:ops:objectives", "amen:ops:finance"],
      // Nouveaux droits sensibles : repris par ceux qui le faisaient déjà, rien de plus.
      "amen:ops:customer-edit": ["amen:ops:sell", "amen:ops:clients"],
      "amen:ops:customer-credit": ["amen:ops:finance", "amen:ops:objectives"],
      "amen:ops:cancel": ["amen:ops:finance"],
      "amen:ops:export": ["amen:ops:finance"],
      "amen:ops:planning": ["amen:ops:objectives"],
      "amen:ops:audit": ["amen:ops:users", "amen:ops:settings"],
      // Marges séparées du prix d'achat : reprises par ceux qui les voyaient déjà.
      "amen:ops:margins": ["amen:ops:costs", "amen:ops:finance"],
      "amen:ops:net-margin": ["amen:ops:finance"],
      // Vente sans tournée démarrée : l'encadrement seulement (les vendeurs ambulants démarrent leur tournée).
      "amen:ops:sell-no-tour": ["amen:ops:objectives"],
      // Une page = un droit : repris par les profils qui avaient déjà accès à la page.
      ...Object.fromEntries(
        PAGE_PERMISSIONS.map((page) => [page.key, [...new Set(OPS_PAGES_LEGACY(page.key))]]),
      ),
    }
    for (const [key, legacy] of Object.entries(carryOver)) {
      // L'espace associés n'est jamais repris automatiquement.
      if (known.has(key) || !known.size || key === "amen:ops:partnership") continue
      const permission = await prisma.permission.findUnique({ where: { key }, select: { id: true } })
      if (!permission) continue
      const holders = await prisma.rolePermission.findMany({ where: { permission: { key: { in: legacy } } }, select: { roleId: true }, distinct: ["roleId"] })
      for (const holder of holders) {
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: holder.roleId, permissionId: permission.id } },
          update: {},
          create: { roleId: holder.roleId, permissionId: permission.id },
        })
      }
    }

    const existing = await prisma.rolePermission.findFirst({
      where: { permission: { key: "amen:ops:access" } },
      select: { roleId: true },
    })
    if (!existing) {
      const adminRoles = await prisma.role.findMany({
        where: {
          OR: [{ key: { contains: "admin" } }, { key: { contains: "direction" } }, { isSystem: true }],
        },
        select: { id: true },
      })
      const roles = adminRoles.length
        ? adminRoles
        : await prisma.role.findMany({ where: { businessUnit: BusinessUnit.AMEN }, select: { id: true } })
      const permissions = await prisma.permission.findMany({
        where: { key: { in: OPS_PERMISSIONS.map((item) => item.key).filter((key) => !OWNER_ONLY_KEYS.includes(key)) } },
        select: { id: true },
      })
      for (const role of roles) {
        for (const permission of permissions) {
          await prisma.rolePermission.upsert({
            where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
            update: {},
            create: { roleId: role.id, permissionId: permission.id },
          })
        }
      }
    }
    const permissions = await prisma.permission.findMany({
      where: { key: { in: OPS_PERMISSIONS.map((item) => item.key) } },
      select: { id: true, key: true },
    })
    const roles = await prisma.role.findMany({
      include: { permissions: { select: { permission: { select: { key: true } } } } },
    })
    for (const role of roles) {
      // Profils créés depuis un modèle : clé « ops-<modèle> ».
      const template = role.key ? OPS_ROLE_TEMPLATES[role.key.replace(/^ops-/, "")] : undefined
      if (!template) continue
      const have = new Set(role.permissions.map((link) => link.permission.key))
      for (const permission of permissions) {
        if (!template.keys.includes(permission.key) || have.has(permission.key)) continue
        await prisma.rolePermission.create({
          data: { roleId: role.id, permissionId: permission.id },
        })
      }
    }
    ensured = true
  } catch (error) {
    console.error("ensureOpsPermissions", error)
  }
}

export function hasOpsAccess(permissionKeys: string[], role?: string | null, denied: string[] = []) {
  // Accès suspendu (droit particulier « retirer l'accès ») : vaut aussi pour la Direction.
  if (denied.includes("amen:ops:access")) return false
  if (role === "ADMIN") return true
  return permissionKeys.includes("amen:ops:access")
}
