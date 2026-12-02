import { prisma } from "@/lib/prisma"
import { BusinessUnit, PermissionAction, PermissionModule } from "@prisma/client"

let ensured = false

const SHOP_PERMS: Array<{
  key: string
  label: string
  module: PermissionModule
  action: PermissionAction
}> = [
  {
    key: "trading:shop:read",
    label: "Lire Tritonis Shop",
    module: PermissionModule.VEHICLES,
    action: PermissionAction.READ,
  },
  {
    key: "trading:shop:create",
    label: "Créer Tritonis Shop",
    module: PermissionModule.VEHICLES,
    action: PermissionAction.CREATE,
  },
  {
    key: "trading:shop:update",
    label: "Modifier Tritonis Shop",
    module: PermissionModule.VEHICLES,
    action: PermissionAction.UPDATE,
  },
  {
    key: "trading:shop:delete",
    label: "Supprimer Tritonis Shop",
    module: PermissionModule.VEHICLES,
    action: PermissionAction.DELETE,
  },
]

export async function ensureTritonisShopPermissions() {
  if (ensured) return
  try {
    for (const perm of SHOP_PERMS) {
      await prisma.permission.upsert({
        where: { key: perm.key },
        update: { label: perm.label },
        create: {
          key: perm.key,
          label: perm.label,
          businessUnit: BusinessUnit.TRADING,
          module: perm.module,
          action: perm.action,
        },
      })
    }

    const tradingRoles = await prisma.role.findMany({
      where: { businessUnit: BusinessUnit.TRADING },
      select: { id: true },
    })
    const permissions = await prisma.permission.findMany({
      where: { key: { in: SHOP_PERMS.map((p) => p.key) } },
      select: { id: true },
    })

    for (const role of tradingRoles) {
      for (const permission of permissions) {
        await prisma.rolePermission.upsert({
          where: {
            roleId_permissionId: { roleId: role.id, permissionId: permission.id },
          },
          update: {},
          create: { roleId: role.id, permissionId: permission.id },
        })
      }
    }
    ensured = true
  } catch (error) {
    console.error("ensureTritonisShopPermissions", error)
  }
}
