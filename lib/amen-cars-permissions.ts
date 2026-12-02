import { prisma } from "@/lib/prisma"
import {
  BusinessUnit,
  PermissionAction,
  PermissionModule,
} from "@prisma/client"

let ensured = false

const CARS_PERMS: Array<{
  key: string
  label: string
  module: PermissionModule
  action: PermissionAction
}> = [
  {
    key: "amen:vehicles:read",
    label: "Lire Amen Cars",
    module: PermissionModule.VEHICLES,
    action: PermissionAction.READ,
  },
  {
    key: "amen:vehicles:create",
    label: "Créer Amen Cars",
    module: PermissionModule.VEHICLES,
    action: PermissionAction.CREATE,
  },
  {
    key: "amen:vehicles:update",
    label: "Modifier Amen Cars",
    module: PermissionModule.VEHICLES,
    action: PermissionAction.UPDATE,
  },
  {
    key: "amen:vehicles:delete",
    label: "Supprimer Amen Cars",
    module: PermissionModule.VEHICLES,
    action: PermissionAction.DELETE,
  },
]

export async function ensureAmenCarsPermissions() {
  if (ensured) return
  try {
  for (const perm of CARS_PERMS) {
    await prisma.permission.upsert({
      where: { key: perm.key },
      update: { label: perm.label },
      create: {
        key: perm.key,
        label: perm.label,
        businessUnit: BusinessUnit.AMEN,
        module: perm.module,
        action: perm.action,
      },
    })
  }

  const amenRoles = await prisma.role.findMany({
    where: { businessUnit: BusinessUnit.AMEN },
    select: { id: true },
  })
  const permissions = await prisma.permission.findMany({
    where: { key: { in: CARS_PERMS.map((p) => p.key) } },
    select: { id: true },
  })

  for (const role of amenRoles) {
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
    console.error("ensureAmenCarsPermissions", error)
  }
}
