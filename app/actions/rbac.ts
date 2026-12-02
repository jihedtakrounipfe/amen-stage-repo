"use server"

import { prisma } from "@/lib/prisma"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import {
  BusinessUnit,
  PermissionAction,
  PermissionModule,
  UserRole,
} from "@prisma/client"
import { revalidatePath } from "next/cache"
import bcrypt from "bcryptjs"

function slugifyKey(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
}

export async function createRoleAction(params: {
  businessUnit: BusinessUnit
  name: string
  key?: string
}) {
  const user = await getSessionUser()
  await assertPermission(user.id, `${params.businessUnit.toLowerCase()}:roles:create`)

  const key = (params.key && slugifyKey(params.key)) || slugifyKey(params.name)
  const role = await prisma.role.create({
    data: {
      name: params.name.trim(),
      key,
      businessUnit: params.businessUnit,
      isSystem: false,
    },
  })

  revalidatePath(`/admin/${params.businessUnit.toLowerCase()}/roles`)
  return { success: true, role }
}

export async function updateRoleAction(params: {
  businessUnit: BusinessUnit
  roleId: string
  name?: string
  key?: string
}) {
  const user = await getSessionUser()
  await assertPermission(user.id, `${params.businessUnit.toLowerCase()}:roles:update`)

  const data: any = {}
  if (typeof params.name === "string") data.name = params.name.trim()
  if (typeof params.key === "string") data.key = slugifyKey(params.key)

  const role = await prisma.role.update({
    where: { id: params.roleId },
    data,
  })

  revalidatePath(`/admin/${params.businessUnit.toLowerCase()}/roles`)
  revalidatePath(`/admin/${params.businessUnit.toLowerCase()}/roles/${params.roleId}`)
  return { success: true, role }
}

export async function deleteRoleAction(params: {
  businessUnit: BusinessUnit
  roleId: string
}) {
  const user = await getSessionUser()
  await assertPermission(user.id, `${params.businessUnit.toLowerCase()}:roles:delete`)

  await prisma.rolePermission.deleteMany({ where: { roleId: params.roleId } })
  await prisma.userRoleLink.deleteMany({ where: { roleId: params.roleId } })
  await prisma.role.delete({ where: { id: params.roleId } })

  revalidatePath(`/admin/${params.businessUnit.toLowerCase()}/roles`)
  return { success: true }
}

export async function setRolePermissionsAction(params: {
  businessUnit: BusinessUnit
  roleId: string
  permissionIds: string[]
}) {
  const user = await getSessionUser()
  await assertPermission(user.id, `${params.businessUnit.toLowerCase()}:roles:update`)

  await prisma.rolePermission.deleteMany({ where: { roleId: params.roleId } })
  if (params.permissionIds.length) {
    await prisma.rolePermission.createMany({
      data: params.permissionIds.map((permissionId) => ({
        roleId: params.roleId,
        permissionId,
      })),
      skipDuplicates: true,
    })
  }

  revalidatePath(`/admin/${params.businessUnit.toLowerCase()}/roles/${params.roleId}`)
  return { success: true }
}

export async function updatePermissionLabelAction(params: {
  businessUnit: BusinessUnit
  permissionId: string
  label: string
}) {
  const user = await getSessionUser()
  await assertPermission(
    user.id,
    `${params.businessUnit.toLowerCase()}:permissions:update`
  )

  const permission = await prisma.permission.update({
    where: { id: params.permissionId },
    data: { label: params.label.trim() },
  })

  revalidatePath(`/admin/${params.businessUnit.toLowerCase()}/permissions`)
  return { success: true, permission }
}

export async function createPermissionAction(params: {
  businessUnit: BusinessUnit
  module: PermissionModule
  action: PermissionAction
  label: string
  key?: string
}) {
  try {
    const user = await getSessionUser()
    await assertPermission(
      user.id,
      `${params.businessUnit.toLowerCase()}:permissions:create`
    )

    const buKey = params.businessUnit.toLowerCase()
    const moduleKey = String(params.module).toLowerCase()
    const actionKey = String(params.action).toLowerCase()
    const key = (params.key?.trim() || `${buKey}:${moduleKey}:${actionKey}`).toLowerCase()

    // Vérifier si la permission existe déjà
    const existing = await prisma.permission.findUnique({
      where: { key },
    })

    if (existing) {
      return {
        success: false,
        error: `Une permission avec la clé "${key}" existe déjà.`,
      }
    }

    try {
      const permission = await prisma.permission.create({
        data: {
          key,
          label: params.label.trim(),
          businessUnit: params.businessUnit,
          module: params.module,
          action: params.action,
        },
      })

      revalidatePath(`/admin/${buKey}/permissions`)
      return { success: true, permission }
    } catch (createError: any) {
      // Gérer spécifiquement l'erreur de contrainte unique (race condition possible)
      if (createError.code === 'P2002' && createError.meta?.target?.includes('key')) {
        return {
          success: false,
          error: `Une permission avec la clé "${key}" existe déjà.`,
        }
      }
      throw createError // Re-lancer les autres erreurs
    }
  } catch (error: any) {
    return {
      success: false,
      error: error.message || "Erreur lors de la création de la permission",
    }
  }
}

export async function deletePermissionAction(params: {
  businessUnit: BusinessUnit
  permissionId: string
}) {
  const user = await getSessionUser()
  await assertPermission(
    user.id,
    `${params.businessUnit.toLowerCase()}:permissions:delete`
  )

  await prisma.rolePermission.deleteMany({
    where: { permissionId: params.permissionId },
  })
  await prisma.permission.delete({ where: { id: params.permissionId } })

  revalidatePath(`/admin/${params.businessUnit.toLowerCase()}/permissions`)
  return { success: true }
}

export async function setUserRolesAction(params: {
  businessUnit: BusinessUnit
  userId: string
  roleIds: string[]
}) {
  const user = await getSessionUser()
  await assertPermission(user.id, `${params.businessUnit.toLowerCase()}:users:update`)

  // Récupérer tous les rôles existants de l'utilisateur avec leurs businessUnit
  const existingUserRoles = await prisma.userRoleLink.findMany({
    where: { userId: params.userId },
    include: { role: true },
  })

  // Identifier les rôles à supprimer : uniquement ceux du même businessUnit (pas les autres, pas les globaux)
  const rolesToDelete = existingUserRoles
    .filter((ur) => {
      // Supprimer uniquement les rôles du même businessUnit
      return ur.role.businessUnit === params.businessUnit
    })
    .map((ur) => ur.roleId)

  // Supprimer uniquement les rôles du businessUnit concerné
  if (rolesToDelete.length > 0) {
    await prisma.userRoleLink.deleteMany({
      where: {
        userId: params.userId,
        roleId: { in: rolesToDelete },
      },
    })
  }

  // Ajouter les nouveaux rôles (en excluant ceux déjà présents)
  const existingRoleIds = new Set(existingUserRoles.map((ur) => ur.roleId))
  const newRoleIds = params.roleIds.filter((id) => !existingRoleIds.has(id))

  if (newRoleIds.length > 0) {
    await prisma.userRoleLink.createMany({
      data: newRoleIds.map((roleId) => ({ userId: params.userId, roleId })),
      skipDuplicates: true,
    })
  }

  revalidatePath(`/admin/${params.businessUnit.toLowerCase()}/users`)
  revalidatePath(`/admin/${params.businessUnit.toLowerCase()}/users/${params.userId}`)
  return { success: true }
}

export async function createUserAction(params: {
  businessUnit: BusinessUnit
  email: string
  name?: string
  password: string
  legacyRole?: UserRole
  roleIds?: string[]
  clientData?: any // Données client supplémentaires (phone, whatsapp, address, billing, banking, etc.)
}) {
  const user = await getSessionUser()
  await assertPermission(user.id, `${params.businessUnit.toLowerCase()}:users:create`)

  const hashedPassword = await bcrypt.hash(params.password, 10)
  const created = await prisma.user.create({
    data: {
      email: params.email.trim().toLowerCase(),
      name: params.name?.trim() || null,
      password: hashedPassword,
      role: params.legacyRole ?? UserRole.AGENT,
      clientData: params.clientData || null,
    },
  })

  const roleIds = params.roleIds ?? []
  if (roleIds.length) {
    await prisma.userRoleLink.createMany({
      data: roleIds.map((roleId) => ({ userId: created.id, roleId })),
      skipDuplicates: true,
    })
  }

  revalidatePath(`/admin/${params.businessUnit.toLowerCase()}/users`)
  return { success: true, user: created }
}

export async function updateUserAction(params: {
  businessUnit: BusinessUnit
  userId: string
  email?: string
  name?: string
  password?: string
  clientData?: any
}) {
  const user = await getSessionUser()
  await assertPermission(user.id, `${params.businessUnit.toLowerCase()}:users:update`)

  const data: any = {}
  if (typeof params.email === "string") data.email = params.email.trim().toLowerCase()
  if (typeof params.name === "string") data.name = params.name.trim() || null
  if (typeof params.password === "string" && params.password) {
    data.password = await bcrypt.hash(params.password, 10)
  }
  if (params.clientData !== undefined) data.clientData = params.clientData

  await prisma.user.update({
    where: { id: params.userId },
    data,
  })

  revalidatePath(`/admin/${params.businessUnit.toLowerCase()}/users`)
  revalidatePath(`/admin/${params.businessUnit.toLowerCase()}/clients`)
  revalidatePath(`/admin/${params.businessUnit.toLowerCase()}/clients/${params.userId}`)
  return { success: true }
}

export async function deleteUserAction(params: {
  businessUnit: BusinessUnit
  userId: string
}) {
  const user = await getSessionUser()
  await assertPermission(user.id, `${params.businessUnit.toLowerCase()}:users:delete`)

  await prisma.userRoleLink.deleteMany({ where: { userId: params.userId } })
  await prisma.account.deleteMany({ where: { userId: params.userId } })
  await prisma.session.deleteMany({ where: { userId: params.userId } })
  await prisma.user.delete({ where: { id: params.userId } })

  revalidatePath(`/admin/${params.businessUnit.toLowerCase()}/users`)
  revalidatePath(`/admin/${params.businessUnit.toLowerCase()}/clients`)
  return { success: true }
}


