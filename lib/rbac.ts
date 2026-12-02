import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { cache } from "react"
import { redirect } from "next/navigation"

export type PermissionKey = string

export const getSessionUser = cache(async () => {
  const session = await auth()
  if (!session?.user) {
    redirect("/login")
  }
  return session.user
})

export const getUserPermissionKeys = cache(async (userId: string) => {
  const userRoles = await prisma.userRoleLink.findMany({
    where: { userId },
    include: {
      role: {
        include: {
          permissions: {
            include: { permission: true },
          },
        },
      },
    },
  })

  const keys = new Set<string>()
  for (const link of userRoles) {
    for (const rp of link.role.permissions) {
      keys.add(rp.permission.key)
    }
  }
  return Array.from(keys)
})

export async function can(userId: string, permissionKey: PermissionKey) {
  const keys = await getUserPermissionKeys(userId)
  return keys.includes(permissionKey)
}

export async function requirePermission(permissionKey: PermissionKey) {
  const user = await getSessionUser()
  const ok = await can(user.id, permissionKey)
  if (!ok) {
    redirect("/unauthorized")
  }
  return user
}

export async function assertPermission(userId: string, permissionKey: PermissionKey) {
  const ok = await can(userId, permissionKey)
  if (!ok) {
    throw new Error("FORBIDDEN")
  }
}




