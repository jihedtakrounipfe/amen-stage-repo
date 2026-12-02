import { notFound, redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { BusinessUnit, PermissionAction, PermissionModule } from "@prisma/client"
import {
  deleteRoleAction,
  setRolePermissionsAction,
  updateRoleAction,
} from "@/app/actions/rbac"
import { getSessionUser, getUserPermissionKeys, requirePermission } from "@/lib/rbac"

export default async function TradingRoleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("trading:roles:read")
  const { id } = await params

  const user = await getSessionUser()
  const keys = await getUserPermissionKeys(user.id)
  const canUpdate = keys.includes("trading:roles:update")
  const canDelete = keys.includes("trading:roles:delete")

  const role = await prisma.role.findUnique({
    where: { id },
    include: {
      permissions: { include: { permission: true } },
    },
  })
  if (!role) notFound()

  const permissions = await prisma.permission.findMany({
    where: { businessUnit: BusinessUnit.TRADING },
    orderBy: [{ module: "asc" }, { action: "asc" }],
  })

  const selected = new Set(role.permissions.map((rp) => rp.permissionId))

  async function updateRole(formData: FormData) {
    "use server"
    const name = String(formData.get("name") || "").trim()
    const key = String(formData.get("key") || "").trim()
    await updateRoleAction({
      businessUnit: BusinessUnit.TRADING,
      roleId: id,
      name: name || undefined,
      key: key || undefined,
    })
  }

  async function savePermissions(formData: FormData) {
    "use server"
    const ids = formData.getAll("permissionIds").map(String)
    await setRolePermissionsAction({
      businessUnit: BusinessUnit.TRADING,
      roleId: id,
      permissionIds: ids,
    })
  }

  async function deleteRole() {
    "use server"
    await deleteRoleAction({ businessUnit: BusinessUnit.TRADING, roleId: id })
    redirect("/admin/trading/roles")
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

      <div className="border border-slate-200 bg-white rounded-xl shadow-sm">
        <div className="border-b border-slate-200 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Informations du rôle</h2>
        </div>
        <div className="p-6">
          <form action={updateRole} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide">
                  Nom
                </label>
                <input
                  name="name"
                  defaultValue={role.name}
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 focus:border-[#3E4E6F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none disabled:bg-slate-50 disabled:text-slate-500"
                  disabled={!canUpdate}
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide">
                  Key
                </label>
                <input
                  name="key"
                  defaultValue={role.key}
                  className="h-11 w-full rounded-lg border border-slate-300 bg-slate-50 px-4 text-sm font-mono text-slate-700 focus:border-[#3E4E6F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] focus:bg-white transition-all outline-none disabled:bg-slate-50 disabled:text-slate-500"
                  disabled={!canUpdate || role.isSystem}
                />
              </div>
              <div className="space-y-2 flex items-end">
                <button
                  type="submit"
                  disabled={!canUpdate}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Enregistrer
                </button>
              </div>
            </div>
            {role.isSystem ? (
              <p className="text-xs text-amber-600 bg-amber-50 p-3 rounded-lg border border-amber-200">
                ⚠️ Les rôles système ont une key protégée et ne peuvent pas être modifiés.
              </p>
            ) : null}
          </form>
        </div>
      </div>

      <div className="border border-slate-200 bg-white rounded-xl shadow-sm">
        <div className="border-b border-slate-200 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Permissions (Trading)</h2>
        </div>
        <div className="p-6">
          <form action={savePermissions} className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              {Object.values(PermissionModule)
                .filter((module) => {
                  // Exclure les modules COMMANDES et EXPEDITIONS (opérations logistiques retirées)
                  return module !== PermissionModule.COMMANDES && module !== PermissionModule.EXPEDITIONS
                })
                .map((module) => {
                const modulePerms = permissions.filter((p) => p.module === module)
                if (!modulePerms.length) return null
                return (
                  <div key={module} className="rounded-lg border border-slate-200 bg-slate-50/30 p-4">
                    <div className="mb-3 text-sm font-semibold text-slate-900 uppercase tracking-wide">{module}</div>
                    <div className="space-y-2.5">
                      {Object.values(PermissionAction).map((action) => {
                        const p = modulePerms.find((x) => x.action === action)
                        if (!p) return null
                        return (
                          <label
                            key={p.id}
                            className={`flex items-center gap-3 p-2.5 rounded-lg border transition-all cursor-pointer ${
                              selected.has(p.id)
                                ? 'border-[rgba(46,58,95,0.4)] bg-[rgba(46,58,95,0.1)]'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            } ${!canUpdate ? 'opacity-50 cursor-not-allowed' : ''}`}
                          >
                            <input
                              type="checkbox"
                              name="permissionIds"
                              value={p.id}
                              defaultChecked={selected.has(p.id)}
                              disabled={!canUpdate}
                              className="h-4 w-4 rounded border-slate-300 text-[#3E4E6F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] focus:ring-offset-0 cursor-pointer accent-[#3E4E6F]"
                            />
                            <code className="text-xs font-mono text-slate-700">{p.key}</code>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-200">
              <p className="text-xs text-slate-500">
                {selected.size} permission{selected.size > 1 ? 's' : ''} sélectionnée{selected.size > 1 ? 's' : ''}
              </p>
              <button
                type="submit"
                disabled={!canUpdate}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl hover:shadow-[rgba(62,78,111,0.35)] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Sauvegarder les permissions
              </button>
            </div>
          </form>

          {canDelete && !role.isSystem && (
            <form action={deleteRole} className="mt-6 pt-6 border-t border-red-200">
              <button
                type="submit"
                disabled={!canDelete || role.isSystem}
                className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm hover:shadow"
              >
                Supprimer ce rôle
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}



