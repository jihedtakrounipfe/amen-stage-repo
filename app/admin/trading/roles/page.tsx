import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { BusinessUnit } from "@prisma/client"
import { getSessionUser, getUserPermissionKeys, requirePermission } from "@/lib/rbac"
import { createRoleAction } from "@/app/actions/rbac"

export default async function TradingRolesPage() {
  await requirePermission("trading:roles:read")
  const user = await getSessionUser()
  const keys = await getUserPermissionKeys(user.id)
  const canCreate = keys.includes("trading:roles:create")

  const roles = await prisma.role.findMany({
    where: {
      OR: [{ businessUnit: null }, { businessUnit: BusinessUnit.TRADING }],
    },
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
  })

  async function createRole(formData: FormData) {
    "use server"
    const name = String(formData.get("name") || "").trim()
    const key = String(formData.get("key") || "").trim()
    if (!name) return
    await createRoleAction({ businessUnit: BusinessUnit.TRADING, name, key: key || undefined })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <h1 className="text-2xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">Rôles</h1>
      </div>

      {canCreate ? (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
          <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Nouveau rôle</h2>
          </div>
          <div className="p-6">
            <form action={createRole} className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                  Nom <span className="text-red-500">*</span>
                </label>
                <input
                  name="name"
                  placeholder="Ex: Commercial"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                  Key (optionnel)
                </label>
                <input
                  name="key"
                  placeholder="Laisser vide pour auto-génération"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 px-4 text-sm font-mono text-slate-700 dark:text-slate-300 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] focus:bg-white dark:focus:bg-slate-600 transition-all outline-none"
                />
              </div>
              <div className="space-y-2 flex items-end">
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl transition-all duration-300"
                >
                  Créer
                </button>
              </div>
            </form>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-700/50 p-3 rounded-lg border border-slate-200 dark:border-slate-600">
              💡 Conseil: laissez &quot;key&quot; vide, elle sera générée automatiquement à partir du nom.
            </p>
          </div>
        </div>
      ) : null}

      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Liste des rôles</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50">
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Nom</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Key</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">BU</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Type</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-slate-800 divide-y divide-slate-100 dark:divide-slate-700">
              {roles.map((r) => (
                <tr key={r.id} className="transition-all duration-150 hover:bg-gradient-to-r hover:from-[rgba(46,58,95,0.1)] hover:to-[rgba(46,58,95,0.08)] dark:hover:from-[rgba(62,78,111,0.2)] dark:hover:to-[rgba(62,78,111,0.15)] group">
                  <td className="py-4 px-6">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{r.name}</span>
                  </td>
                  <td className="py-4 px-6">
                    <code className="text-xs font-mono text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-700 px-2 py-1 rounded border border-slate-200 dark:border-slate-600">
                      {r.key}
                    </code>
                  </td>
                  <td className="py-4 px-6">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-[rgba(46,58,95,0.15)] dark:bg-[rgba(62,78,111,0.2)] text-[#2E3A5F] dark:text-[#5A6A8F] border border-[rgba(46,58,95,0.3)] dark:border-[rgba(62,78,111,0.4)]">
                      {r.businessUnit ?? "GLOBAL"}
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold border ${
                      r.isSystem 
                        ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800' 
                        : 'bg-[rgba(46,58,95,0.15)] dark:bg-[rgba(62,78,111,0.2)] text-[#2E3A5F] dark:text-[#5A6A8F] border-[rgba(46,58,95,0.3)] dark:border-[rgba(62,78,111,0.4)]'
                    }`}>
                      {r.isSystem ? "Système" : "Custom"}
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    <Link href={`/admin/trading/roles/${r.id}`}>
                      <button className="inline-flex items-center px-3 py-1.5 text-xs font-medium border border-[rgba(46,58,95,0.3)] dark:border-[rgba(62,78,111,0.4)] rounded-lg bg-white dark:bg-slate-700 hover:bg-gradient-to-r hover:from-[rgba(46,58,95,0.1)] hover:to-[rgba(46,58,95,0.15)] dark:hover:from-[rgba(62,78,111,0.2)] dark:hover:to-[rgba(62,78,111,0.25)] hover:border-[rgba(46,58,95,0.4)] dark:hover:border-[rgba(62,78,111,0.5)] hover:text-[#2E3A5F] dark:hover:text-[#5A6A8F] text-slate-700 dark:text-slate-200 transition-all duration-200 shadow-sm hover:shadow">
                        Gérer
                      </button>
                    </Link>
                  </td>
                </tr>
              ))}
              {!roles.length ? (
                <tr>
                  <td className="py-12 text-center text-slate-400 dark:text-slate-500" colSpan={5}>
                    <div className="flex flex-col items-center gap-2">
                      <p className="text-sm font-medium">Aucun rôle</p>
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



