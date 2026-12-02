import { notFound, redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { BusinessUnit, PermissionAction, PermissionModule } from "@prisma/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  deleteRoleAction,
  setRolePermissionsAction,
  updateRoleAction,
} from "@/app/actions/rbac"
import { getSessionUser, getUserPermissionKeys, requirePermission } from "@/lib/rbac"

export default async function AmenRoleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("amen:roles:read")
  const { id } = await params

  const user = await getSessionUser()
  const keys = await getUserPermissionKeys(user.id)
  const canUpdate = keys.includes("amen:roles:update")
  const canDelete = keys.includes("amen:roles:delete")

  const role = await prisma.role.findUnique({
    where: { id },
    include: {
      permissions: { include: { permission: true } },
    },
  })
  if (!role) notFound()

  const permissions = await prisma.permission.findMany({
    where: { businessUnit: BusinessUnit.AMEN },
    orderBy: [{ module: "asc" }, { action: "asc" }],
  })

  const selected = new Set(role.permissions.map((rp) => rp.permissionId))

  async function updateRole(formData: FormData) {
    "use server"
    const name = String(formData.get("name") || "").trim()
    const key = String(formData.get("key") || "").trim()
    await updateRoleAction({
      businessUnit: BusinessUnit.AMEN,
      roleId: id,
      name: name || undefined,
      key: key || undefined,
    })
  }

  async function savePermissions(formData: FormData) {
    "use server"
    const ids = formData.getAll("permissionIds").map(String)
    await setRolePermissionsAction({
      businessUnit: BusinessUnit.AMEN,
      roleId: id,
      permissionIds: ids,
    })
  }

  async function deleteRole() {
    "use server"
    await deleteRoleAction({ businessUnit: BusinessUnit.AMEN, roleId: id })
    redirect("/admin/amen/roles")
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold">{role.name}</h1>
          <p className="text-sm text-muted-foreground">
            {role.key} · {role.businessUnit ?? "GLOBAL"} ·{" "}
            {role.isSystem ? "Système" : "Custom"}
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Informations</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={updateRole} className="grid gap-3 sm:grid-cols-3">
            <input
              name="name"
              defaultValue={role.name}
              className="h-10 rounded-md border px-3 text-sm"
              disabled={!canUpdate}
            />
            <input
              name="key"
              defaultValue={role.key}
              className="h-10 rounded-md border px-3 text-sm font-mono"
              disabled={!canUpdate || role.isSystem}
            />
            <Button type="submit" disabled={!canUpdate}>
              Enregistrer
            </Button>
          </form>
          {role.isSystem ? (
            <p className="mt-2 text-xs text-muted-foreground">
              Les rôles système ont une key protégée.
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Permissions (AMEN)</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={savePermissions} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              {Object.values(PermissionModule).map((module) => {
                const modulePerms = permissions.filter((p) => p.module === module)
                if (!modulePerms.length) return null
                return (
                  <div key={module} className="rounded-md border p-3">
                    <div className="mb-2 text-sm font-medium">{module}</div>
                    <div className="space-y-2">
                      {Object.values(PermissionAction).map((action) => {
                        const p = modulePerms.find((x) => x.action === action)
                        if (!p) return null
                        return (
                          <label
                            key={p.id}
                            className="flex items-center gap-2 text-sm"
                          >
                            <input
                              type="checkbox"
                              name="permissionIds"
                              value={p.id}
                              defaultChecked={selected.has(p.id)}
                              disabled={!canUpdate}
                            />
                            <span className="font-mono text-xs">{p.key}</span>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="flex items-center justify-between gap-3">
              <Button type="submit" disabled={!canUpdate}>
                Sauvegarder permissions
              </Button>
            </div>
          </form>

          {canDelete && !role.isSystem && (
            <form action={deleteRole} className="mt-4">
              <Button
                type="submit"
                variant="destructive"
                disabled={!canDelete || role.isSystem}
              >
                Supprimer rôle
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}



