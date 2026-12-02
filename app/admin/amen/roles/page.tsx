import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { BusinessUnit } from "@prisma/client"
import { getSessionUser, getUserPermissionKeys, requirePermission } from "@/lib/rbac"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { createRoleAction } from "@/app/actions/rbac"

export default async function AmenRolesPage() {
  await requirePermission("amen:roles:read")
  const user = await getSessionUser()
  const keys = await getUserPermissionKeys(user.id)
  const canCreate = keys.includes("amen:roles:create")

  const roles = await prisma.role.findMany({
    where: {
      OR: [{ businessUnit: null }, { businessUnit: BusinessUnit.AMEN }],
    },
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
  })

  async function createRole(formData: FormData) {
    "use server"
    const name = String(formData.get("name") || "").trim()
    const key = String(formData.get("key") || "").trim()
    if (!name) return
    await createRoleAction({ businessUnit: BusinessUnit.AMEN, name, key: key || undefined })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <h1 className="text-2xl font-bold">Rôles</h1>
      </div>

      {canCreate ? (
        <Card>
          <CardHeader>
            <CardTitle>Nouveau rôle</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={createRole} className="grid gap-3 sm:grid-cols-3">
              <input
                name="name"
                placeholder="Nom (ex: Agent Dossiers)"
                className="h-10 rounded-md border px-3 text-sm"
                required
              />
              <input
                name="key"
                placeholder="Key (optionnel)"
                className="h-10 rounded-md border px-3 text-sm"
              />
              <Button type="submit">Créer</Button>
            </form>
            <p className="mt-2 text-xs text-muted-foreground">
              Conseil: laisse “key” vide, elle sera générée automatiquement.
            </p>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Liste</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 pr-4">Nom</th>
                  <th className="py-2 pr-4">Key</th>
                  <th className="py-2 pr-4">BU</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {roles.map((r) => (
                  <tr key={r.id} className="border-b">
                    <td className="py-2 pr-4">{r.name}</td>
                    <td className="py-2 pr-4 font-mono text-xs">{r.key}</td>
                    <td className="py-2 pr-4">{r.businessUnit ?? "GLOBAL"}</td>
                    <td className="py-2 pr-4">
                      {r.isSystem ? "Système" : "Custom"}
                    </td>
                    <td className="py-2">
                      <Link href={`/admin/amen/roles/${r.id}`}>
                        <Button variant="outline" size="sm">
                          Gérer
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
                {!roles.length ? (
                  <tr>
                    <td className="py-4 text-muted-foreground" colSpan={5}>
                      Aucun rôle.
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



