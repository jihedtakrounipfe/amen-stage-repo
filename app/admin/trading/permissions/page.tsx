import { prisma } from "@/lib/prisma"
import { BusinessUnit, PermissionAction, PermissionModule } from "@prisma/client"
import { getSessionUser, getUserPermissionKeys, requirePermission } from "@/lib/rbac"
import {
  createPermissionAction,
  deletePermissionAction,
  updatePermissionLabelAction,
} from "@/app/actions/rbac"

export default async function TradingPermissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string }>
}) {
  await requirePermission("trading:permissions:read")
  const user = await getSessionUser()
  const keys = await getUserPermissionKeys(user.id)
  const canCreate = keys.includes("trading:permissions:create")
  const canUpdate = keys.includes("trading:permissions:update")
  const canDelete = keys.includes("trading:permissions:delete")

  const params = await searchParams
  const searchQuery = params.search?.trim()

  const perms = await prisma.permission.findMany({
    where: { 
      businessUnit: BusinessUnit.TRADING,
      // Exclure les modules COMMANDES et EXPEDITIONS (opérations logistiques retirées)
      module: {
        notIn: [PermissionModule.COMMANDES, PermissionModule.EXPEDITIONS],
      },
      // Filtrer par label si une recherche est fournie
      // Note: MySQL ne supporte pas mode: "insensitive", on utilise contains qui est sensible à la casse
      ...(searchQuery && {
        label: {
          contains: searchQuery,
        },
      }),
    },
    orderBy: [{ module: "asc" }, { action: "asc" }],
  })

  async function createPermission(formData: FormData) {
    "use server"
    const label = String(formData.get("label") || "").trim()
    const permissionModule = String(formData.get("module") || "") as PermissionModule
    const action = String(formData.get("action") || "") as PermissionAction
    const key = String(formData.get("key") || "").trim()
    if (!label) return
    
    const result = await createPermissionAction({
      businessUnit: BusinessUnit.TRADING,
      label,
      module: permissionModule,
      action,
      key: key || undefined,
    })
    
    if (!result.success) {
      throw new Error(result.error || "Erreur lors de la création de la permission")
    }
  }

  async function updateLabel(permissionId: string, formData: FormData) {
    "use server"
    const label = String(formData.get("label") || "").trim()
    if (!label) return
    await updatePermissionLabelAction({
      businessUnit: BusinessUnit.TRADING,
      permissionId,
      label,
    })
  }

  async function deletePerm(permissionId: string) {
    "use server"
    await deletePermissionAction({
      businessUnit: BusinessUnit.TRADING,
      permissionId,
    })
  }

  return (
    <div className="space-y-6">
      <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
          Permissions
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
          Gestion des permissions RBAC pour Trading
        </p>
      </div>

      {canCreate ? (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
          <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Nouvelle permission</h2>
          </div>
          <div className="p-6">
            <form action={createPermission} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-4">
                <div className="space-y-2 md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                    Label <span className="text-red-500">*</span>
                  </label>
                  <input
                    name="label"
                    placeholder="Ex: Accès import véhicules"
                    className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                    Module
                  </label>
                  <select
                    name="module"
                    className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_1rem_center] bg-no-repeat"
                    defaultValue={PermissionModule.VEHICLES}
                  >
                    {Object.values(PermissionModule)
                      .filter((m) => m !== PermissionModule.COMMANDES && m !== PermissionModule.EXPEDITIONS)
                      .map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                    Action
                  </label>
                  <select
                    name="action"
                    className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_1rem_center] bg-no-repeat"
                    defaultValue={PermissionAction.READ}
                  >
                    {Object.values(PermissionAction).map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-4">
                <div className="space-y-2 md:col-span-3">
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
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Liste des permissions (Trading)</h2>
              {searchQuery && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {perms.length} permission{perms.length > 1 ? "s" : ""} trouvée{perms.length > 1 ? "s" : ""}
                </p>
              )}
            </div>
            <form method="get" className="flex-1 max-w-md">
              <div className="relative">
                <input
                  type="search"
                  name="search"
                  placeholder="Rechercher par label..."
                  defaultValue={searchQuery || ""}
                  className="w-full h-10 pl-10 pr-4 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                />
                <svg
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
                {searchQuery && (
                  <a
                    href="/admin/trading/permissions"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                    title="Effacer la recherche"
                  >
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </a>
                )}
              </div>
            </form>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50">
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Key</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Module</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Action</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Label</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-slate-800 divide-y divide-slate-100 dark:divide-slate-700">
              {perms.map((p) => (
                <tr key={p.id} className="transition-all duration-150 hover:bg-gradient-to-r hover:from-[rgba(46,58,95,0.1)] hover:to-[rgba(46,58,95,0.08)] dark:hover:from-[rgba(62,78,111,0.2)] dark:hover:to-[rgba(62,78,111,0.15)] group align-top">
                  <td className="py-4 px-6">
                    <code className="text-xs font-mono text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-700 px-2 py-1 rounded border border-slate-200 dark:border-slate-600">
                      {p.key}
                    </code>
                  </td>
                  <td className="py-4 px-6">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                      {p.module}
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800">
                      {p.action}
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    <form action={updateLabel.bind(null, p.id)} className="flex gap-2">
                      <input
                        name="label"
                        defaultValue={p.label}
                        className="h-9 flex-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none disabled:bg-slate-50 dark:disabled:bg-slate-800 disabled:text-slate-500 dark:disabled:text-slate-400"
                        disabled={!canUpdate}
                      />
                      <button
                        type="submit"
                        disabled={!canUpdate}
                        className="inline-flex items-center px-3 py-1.5 text-xs font-medium bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                      >
                        OK
                      </button>
                    </form>
                  </td>
                  <td className="py-4 px-6">
                    <form action={deletePerm.bind(null, p.id)}>
                      <button
                        type="submit"
                        disabled={!canDelete}
                        className="inline-flex items-center px-3 py-1.5 text-xs font-medium bg-red-600 hover:bg-red-700 text-white rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                      >
                        Supprimer
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
              {!perms.length ? (
                <tr>
                  <td className="py-12 text-center text-slate-400 dark:text-slate-500" colSpan={5}>
                    <div className="flex flex-col items-center gap-2">
                      <p className="text-sm font-medium">
                        {searchQuery
                          ? `Aucune permission trouvée pour "${searchQuery}"`
                          : "Aucune permission"}
                      </p>
                      {searchQuery && (
                        <a
                          href="/admin/trading/permissions"
                          className="text-xs text-[#3E4E6F] dark:text-[#5A6A8F] hover:underline"
                        >
                          Effacer la recherche
                        </a>
                      )}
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



