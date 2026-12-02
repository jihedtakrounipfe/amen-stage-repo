import { notFound, redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { BusinessUnit } from "@prisma/client"
import { deleteUserAction, setUserRolesAction } from "@/app/actions/rbac"
import { getSessionUser, getUserPermissionKeys, requirePermission } from "@/lib/rbac"

export default async function TradingUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("trading:users:read")
  const { id } = await params

  const current = await getSessionUser()
  const keys = await getUserPermissionKeys(current.id)
  const canUpdate = keys.includes("trading:users:update")
  const canDelete = keys.includes("trading:users:delete")

  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      userRoles: { include: { role: true } },
    },
  })
  if (!user) notFound()

  // Rôles modifiables : TRADING et GLOBAL
  const editableRoles = await prisma.role.findMany({
    where: {
      OR: [{ businessUnit: null }, { businessUnit: BusinessUnit.TRADING }],
    },
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
  })

  // Rôles en lecture seule : AMEN (si l'utilisateur en a)
  const readOnlyRoles = user.userRoles
    .filter((ur) => ur.role.businessUnit === BusinessUnit.AMEN)
    .map((ur) => ur.role)

  const selected = new Set(user.userRoles.map((ur) => ur.roleId))

  async function saveRoles(formData: FormData) {
    "use server"
    const roleIds = formData.getAll("roleIds").map(String)
    await setUserRolesAction({
      businessUnit: BusinessUnit.TRADING,
      userId: id,
      roleIds,
    })
  }

  async function deleteUser() {
    "use server"
    await deleteUserAction({ businessUnit: BusinessUnit.TRADING, userId: id })
    redirect("/admin/trading/users")
  }

  return (
    <div className="space-y-6">
      <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 bg-clip-text text-transparent">
          {user.email}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <span className="text-sm text-slate-600">
            <span className="font-semibold text-slate-900">Nom:</span> {user.name ?? <span className="text-slate-400 italic">Non renseigné</span>}
          </span>
          <span className="text-slate-300">·</span>
          <span className="text-sm text-slate-600">
            <span className="font-semibold text-slate-900">Legacy role:</span> 
            <span className="ml-1.5 inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
              {user.role}
            </span>
          </span>
        </div>
      </div>

      <div className="border border-slate-200 bg-white rounded-xl shadow-sm">
        <div className="border-b border-slate-200 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Rôles RBAC</h2>
        </div>
        <div className="p-6">
          <form action={saveRoles} className="space-y-5">
            {/* Rôles modifiables (TRADING et GLOBAL) */}
            <div>
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Rôles modifiables (Trading & Global)</h3>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {editableRoles.map((r) => (
                  <label 
                    key={r.id} 
                    className={`flex items-start gap-3 p-3 rounded-lg border transition-all cursor-pointer ${
                      selected.has(r.id)
                        ? 'border-[rgba(46,58,95,0.4)] bg-[rgba(46,58,95,0.1)]'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                    } ${!canUpdate ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <input
                      type="checkbox"
                      name="roleIds"
                      value={r.id}
                      defaultChecked={selected.has(r.id)}
                      disabled={!canUpdate}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#3E4E6F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] focus:ring-offset-0 cursor-pointer accent-[#3E4E6F]"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-slate-900 text-sm">{r.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {r.businessUnit ?? "GLOBAL"}
                        {r.isSystem && <span className="ml-1.5 text-amber-600">(Système)</span>}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Rôles en lecture seule (AMEN) */}
            {readOnlyRoles.length > 0 && (
              <div className="pt-4 border-t border-slate-200">
                <h3 className="text-sm font-semibold text-slate-700 mb-3">Rôles AMEN (lecture seule)</h3>
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {readOnlyRoles.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50 opacity-75"
                    >
                      <input
                        type="checkbox"
                        checked={true}
                        disabled={true}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-400 cursor-not-allowed"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-slate-600 text-sm">{r.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          AMEN
                          {r.isSystem && <span className="ml-1.5 text-amber-600">(Système)</span>}
                          <span className="ml-1.5 text-slate-400 italic">(géré depuis AMEN)</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-200">
              <p className="text-xs text-slate-500">
                {editableRoles.filter((r) => selected.has(r.id)).length} rôle{editableRoles.filter((r) => selected.has(r.id)).length > 1 ? 's' : ''} Trading/GLOBAL sélectionné{editableRoles.filter((r) => selected.has(r.id)).length > 1 ? 's' : ''}
                {readOnlyRoles.length > 0 && (
                  <span className="ml-2">
                    · {readOnlyRoles.length} rôle{readOnlyRoles.length > 1 ? 's' : ''} AMEN (lecture seule)
                  </span>
                )}
              </p>
              <button
                type="submit"
                disabled={!canUpdate}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl hover:shadow-[rgba(62,78,111,0.35)] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Sauvegarder les rôles
              </button>
            </div>
          </form>

          {canDelete && (
            <form action={deleteUser} className="mt-6 pt-6 border-t border-slate-200">
              <button
                type="submit"
                disabled={!canDelete}
                className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm hover:shadow"
              >
                Supprimer cet utilisateur
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}



