import { prisma } from "@/lib/prisma"
import { BusinessUnit, PermissionAction, PermissionModule } from "@prisma/client"
import { getSessionUser, getUserPermissionKeys, requirePermission } from "@/lib/rbac"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  createPermissionAction,
  deletePermissionAction,
  updatePermissionLabelAction,
} from "@/app/actions/rbac"

export default async function AmenPermissionsPage() {
  await requirePermission("amen:permissions:read")
  const user = await getSessionUser()
  const keys = await getUserPermissionKeys(user.id)
  const canCreate = keys.includes("amen:permissions:create")
  const canUpdate = keys.includes("amen:permissions:update")
  const canDelete = keys.includes("amen:permissions:delete")

  const perms = await prisma.permission.findMany({
    where: { businessUnit: BusinessUnit.AMEN },
    orderBy: [{ module: "asc" }, { action: "asc" }],
  })

  async function createPermission(formData: FormData) {
    "use server"
    const label = String(formData.get("label") || "").trim()
    const permissionModule = String(formData.get("module") || "") as PermissionModule
    const action = String(formData.get("action") || "") as PermissionAction
    const key = String(formData.get("key") || "").trim()
    if (!label) return
    await createPermissionAction({
      businessUnit: BusinessUnit.AMEN,
      label,
      module: permissionModule,
      action,
      key: key || undefined,
    })
  }

  async function updateLabel(permissionId: string, formData: FormData) {
    "use server"
    const label = String(formData.get("label") || "").trim()
    if (!label) return
    await updatePermissionLabelAction({
      businessUnit: BusinessUnit.AMEN,
      permissionId,
      label,
    })
  }

  async function deletePerm(permissionId: string) {
    "use server"
    await deletePermissionAction({
      businessUnit: BusinessUnit.AMEN,
      permissionId,
    })
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Permissions</h1>

      {canCreate ? (
        <Card>
          <CardHeader>
            <CardTitle>Nouvelle permission</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={createPermission} className="grid gap-3 md:grid-cols-4">
              <input
                name="label"
                placeholder="Label (ex: Accès import dossiers)"
                className="h-10 rounded-md border px-3 text-sm md:col-span-2"
                required
              />
              <select
                name="module"
                className="h-10 rounded-md border px-3 text-sm"
                defaultValue={PermissionModule.DOSSIERS}
              >
                {Object.values(PermissionModule).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                name="action"
                className="h-10 rounded-md border px-3 text-sm"
                defaultValue={PermissionAction.READ}
              >
                {Object.values(PermissionAction).map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              <input
                name="key"
                placeholder="key (optionnel)"
                className="h-10 rounded-md border px-3 text-sm md:col-span-3"
              />
              <Button type="submit">Créer</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Liste (AMEN)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 pr-4">Key</th>
                  <th className="py-2 pr-4">Module</th>
                  <th className="py-2 pr-4">Action</th>
                  <th className="py-2 pr-4">Label</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {perms.map((p) => (
                  <tr key={p.id} className="border-b align-top">
                    <td className="py-2 pr-4 font-mono text-xs">{p.key}</td>
                    <td className="py-2 pr-4">{p.module}</td>
                    <td className="py-2 pr-4">{p.action}</td>
                    <td className="py-2 pr-4">
                      <form action={updateLabel.bind(null, p.id)} className="flex gap-2">
                        <input
                          name="label"
                          defaultValue={p.label}
                          className="h-9 w-full rounded-md border px-2 text-sm"
                          disabled={!canUpdate}
                        />
                        <Button type="submit" size="sm" disabled={!canUpdate}>
                          OK
                        </Button>
                      </form>
                    </td>
                    <td className="py-2">
                      <form action={deletePerm.bind(null, p.id)}>
                        <Button
                          type="submit"
                          variant="destructive"
                          size="sm"
                          disabled={!canDelete}
                        >
                          Supprimer
                        </Button>
                      </form>
                    </td>
                  </tr>
                ))}
                {!perms.length ? (
                  <tr>
                    <td className="py-4 text-muted-foreground" colSpan={5}>
                      Aucune permission.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}



