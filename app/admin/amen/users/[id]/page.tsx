import { notFound, redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { BusinessUnit } from "@prisma/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { deleteUserAction, setUserRolesAction } from "@/app/actions/rbac"
import { getSessionUser, getUserPermissionKeys, requirePermission } from "@/lib/rbac"

export default async function AmenUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("amen:users:read")
  const { id } = await params

  const current = await getSessionUser()
  const keys = await getUserPermissionKeys(current.id)
  const canUpdate = keys.includes("amen:users:update")
  const canDelete = keys.includes("amen:users:delete")

  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      userRoles: { include: { role: true } },
    },
  })
  if (!user) notFound()

  // Rôles modifiables : AMEN et GLOBAL
  const editableRoles = await prisma.role.findMany({
    where: {
      OR: [{ businessUnit: null }, { businessUnit: BusinessUnit.AMEN }],
    },
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
  })

  // Rôles en lecture seule : TRADING (si l'utilisateur en a)
  const readOnlyRoles = user.userRoles
    .filter((ur) => ur.role.businessUnit === BusinessUnit.TRADING)
    .map((ur) => ur.role)

  const selected = new Set(user.userRoles.map((ur) => ur.roleId))

  async function saveRoles(formData: FormData) {
    "use server"
    const roleIds = formData.getAll("roleIds").map(String)
    await setUserRolesAction({
      businessUnit: BusinessUnit.AMEN,
      userId: id,
      roleIds,
    })
  }

  async function deleteUser() {
    "use server"
    await deleteUserAction({ businessUnit: BusinessUnit.AMEN, userId: id })
    redirect("/admin/amen/users")
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{user.email}</h1>
        <p className="text-sm text-muted-foreground">
          {user.name ?? "-"} · legacy: {user.role}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Rôles (RBAC)</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={saveRoles} className="space-y-4">
            {/* Rôles modifiables (AMEN et GLOBAL) */}
            <div>
              <h3 className="text-sm font-semibold mb-3">Rôles modifiables (AMEN & Global)</h3>
              <div className="grid gap-3 md:grid-cols-2">
                {editableRoles.map((r) => (
                  <label key={r.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      name="roleIds"
                      value={r.id}
                      defaultChecked={selected.has(r.id)}
                      disabled={!canUpdate}
                    />
                    <span className="font-medium">{r.name}</span>
                    <span className="text-xs text-muted-foreground">
                      ({r.businessUnit ?? "GLOBAL"})
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Rôles en lecture seule (TRADING) */}
            {readOnlyRoles.length > 0 && (
              <div className="pt-4 border-t">
                <h3 className="text-sm font-semibold mb-3">Rôles Trading (lecture seule)</h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {readOnlyRoles.map((r) => (
                    <div key={r.id} className="flex items-center gap-2 text-sm opacity-75">
                      <input
                        type="checkbox"
                        checked={true}
                        disabled={true}
                        className="cursor-not-allowed"
                      />
                      <span className="font-medium text-muted-foreground">{r.name}</span>
                      <span className="text-xs text-muted-foreground">
                        (TRADING - géré depuis Trading)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-4 border-t">
              <p className="text-xs text-muted-foreground">
                {editableRoles.filter((r) => selected.has(r.id)).length} rôle{editableRoles.filter((r) => selected.has(r.id)).length > 1 ? 's' : ''} AMEN/GLOBAL sélectionné{editableRoles.filter((r) => selected.has(r.id)).length > 1 ? 's' : ''}
                {readOnlyRoles.length > 0 && (
                  <span className="ml-2">
                    · {readOnlyRoles.length} rôle{readOnlyRoles.length > 1 ? 's' : ''} Trading (lecture seule)
                  </span>
                )}
              </p>
              <Button type="submit" disabled={!canUpdate}>
                Sauvegarder
              </Button>
            </div>
          </form>

          {canDelete && (
            <form action={deleteUser} className="mt-4">
              <Button type="submit" variant="destructive" disabled={!canDelete}>
                Supprimer utilisateur
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}



