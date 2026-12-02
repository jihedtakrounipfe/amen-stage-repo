import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { BusinessUnit, UserRole } from "@prisma/client"
import { getSessionUser, getUserPermissionKeys, requirePermission } from "@/lib/rbac"
import { createUserAction } from "@/app/actions/rbac"
import { UserActions } from "./UserActions"

export default async function TradingUsersPage() {
  await requirePermission("trading:users:read")
  const user = await getSessionUser()
  const keys = await getUserPermissionKeys(user.id)
  const canCreate = keys.includes("trading:users:create")

  const users = await prisma.user.findMany({
    where: {
      userRoles: {
        some: {
          role: {
            OR: [
              { businessUnit: BusinessUnit.TRADING },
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
      businessUnit: BusinessUnit.TRADING,
      email,
      name: name || undefined,
      password,
      legacyRole,
    })
  }

  return (
    <div className="space-y-6">
      <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
          Utilisateurs
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
          Gestion des utilisateurs et permissions
        </p>
      </div>

      {canCreate ? (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
          <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Créer un utilisateur</h2>
          </div>
          <div className="p-6">
            <form action={createUser} className="grid gap-4 md:grid-cols-4">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  name="email"
                  type="email"
                  placeholder="user@example.com"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                  Nom
                </label>
                <input
                  name="name"
                  placeholder="Nom complet"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                  Mot de passe <span className="text-red-500">*</span>
                </label>
                <input
                  name="password"
                  type="password"
                  placeholder="••••••••"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                  Rôle Legacy
                </label>
                <select
                  name="legacyRole"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_1rem_center] bg-no-repeat"
                  defaultValue={UserRole.AGENT}
                >
                  {Object.values(UserRole).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="md:col-span-4 inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl transition-all duration-300"
              >
                Créer l&apos;utilisateur
              </button>
            </form>
          </div>
        </div>
      ) : null}

      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Liste des utilisateurs</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50">
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Email</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Nom</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Legacy role</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">RBAC roles</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-slate-800 divide-y divide-slate-100 dark:divide-slate-700">
              {users.map((u) => (
                <tr key={u.id} className="transition-all duration-150 hover:bg-gradient-to-r hover:from-[rgba(46,58,95,0.1)] hover:to-[rgba(46,58,95,0.08)] dark:hover:from-[rgba(62,78,111,0.2)] dark:hover:to-[rgba(62,78,111,0.15)] group">
                  <td className="py-4 px-6">
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100">{u.email}</span>
                  </td>
                  <td className="py-4 px-6">
                    <span className="text-sm text-slate-600 dark:text-slate-300">{u.name ?? <span className="text-slate-400 dark:text-slate-500 italic">-</span>}</span>
                  </td>
                  <td className="py-4 px-6">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-600">
                      {u.role}
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex flex-wrap gap-1.5">
                      {(() => {
                        // Filtrer pour n'afficher que les rôles TRADING ou GLOBAL
                        const relevantRoles = u.userRoles.filter(
                          (x) =>
                            x.role.businessUnit === BusinessUnit.TRADING ||
                            x.role.businessUnit === null
                        )
                        return relevantRoles.length ? (
                          relevantRoles.map((x) => (
                            <span key={x.roleId} className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-[rgba(46,58,95,0.15)] dark:bg-[rgba(62,78,111,0.2)] text-[#2E3A5F] dark:text-[#5A6A8F] border border-[rgba(46,58,95,0.3)] dark:border-[rgba(62,78,111,0.4)]">
                              {x.role.name}
                            </span>
                          ))
                        ) : (
                          <span className="text-sm text-slate-400 dark:text-slate-500 italic">Aucun rôle</span>
                        )
                      })()}
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <UserActions userId={u.id} />
                  </td>
                </tr>
              ))}
              {!users.length ? (
                <tr>
                  <td className="py-12 text-center text-slate-400 dark:text-slate-500" colSpan={5}>
                    <div className="flex flex-col items-center gap-2">
                      <p className="text-sm font-medium">Aucun utilisateur</p>
                    </div>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}



