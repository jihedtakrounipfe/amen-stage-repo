import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { BusinessUnit, UserRole } from "@prisma/client"
import { getSessionUser, getUserPermissionKeys, requirePermission } from "@/lib/rbac"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { createUserAction } from "@/app/actions/rbac"

export default async function AmenUsersPage() {
  await requirePermission("amen:users:read")
  const user = await getSessionUser()
  const keys = await getUserPermissionKeys(user.id)
  const canCreate = keys.includes("amen:users:create")

  const users = await prisma.user.findMany({
    where: {
      userRoles: {
        some: {
          role: {
            OR: [
              { businessUnit: BusinessUnit.AMEN },
              { businessUnit: null }, // Rôles globaux
            ],
          },
        },
      },
    },
    orderBy: [{ createdAt: "desc" }],
    include: {
      userRoles: { include: { role: true } },
    },
  })

  async function createUser(formData: FormData) {
    "use server"
    const email = String(formData.get("email") || "").trim()
    const name = String(formData.get("name") || "").trim()
    const password = String(formData.get("password") || "")
    const legacyRole = String(formData.get("legacyRole") || "AGENT") as UserRole
    if (!email || !password) return
    await createUserAction({
      businessUnit: BusinessUnit.AMEN,
      email,
      name: name || undefined,
      password,
      legacyRole,
    })
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Utilisateurs</h1>

      {canCreate ? (
        <Card>
          <CardHeader>
            <CardTitle>Créer un utilisateur</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={createUser} className="grid gap-3 md:grid-cols-4">
              <input
                name="email"
                placeholder="email"
                className="h-10 rounded-md border px-3 text-sm"
                required
              />
              <input
                name="name"
                placeholder="nom"
                className="h-10 rounded-md border px-3 text-sm"
              />
              <input
                name="password"
                placeholder="mot de passe"
                type="password"
                className="h-10 rounded-md border px-3 text-sm"
                required
              />
              <select
                name="legacyRole"
                className="h-10 rounded-md border px-3 text-sm"
                defaultValue={UserRole.AGENT}
              >
                {Object.values(UserRole).map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <Button type="submit" className="md:col-span-4">
                Créer
              </Button>
            </form>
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
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Nom</th>
                  <th className="py-2 pr-4">Legacy role</th>
                  <th className="py-2 pr-4">RBAC roles</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b">
                    <td className="py-2 pr-4">{u.email}</td>
                    <td className="py-2 pr-4">{u.name ?? "-"}</td>
                    <td className="py-2 pr-4">{u.role}</td>
                    <td className="py-2 pr-4">
                      {(() => {
                        // Filtrer pour n'afficher que les rôles AMEN ou GLOBAL
                        const relevantRoles = u.userRoles.filter(
                          (x) =>
                            x.role.businessUnit === BusinessUnit.AMEN ||
                            x.role.businessUnit === null
                        )
                        return relevantRoles.length
                          ? relevantRoles.map((x) => x.role.name).join(", ")
                          : "-"
                      })()}
                    </td>
                    <td className="py-2">
                      <Link href={`/admin/amen/users/${u.id}`}>
                        <Button size="sm" variant="outline">
                          Gérer
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
                {!users.length ? (
                  <tr>
                    <td className="py-4 text-muted-foreground" colSpan={5}>
                      Aucun utilisateur.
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



