import { notFound, redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { requirePermission, getSessionUser, assertPermission } from "@/lib/rbac"
import { BusinessUnit, DossierStatus } from "@prisma/client"
import { PrintButton } from "@/app/admin/_components/PrintButton"
import { updateTradingDossierStatus } from "@/app/actions/dossier"
import { DossierShareButton } from "./_components/DossierShareButton"
import { SubmitButton } from "../../_components/SubmitButton"

export default async function TradingDossierDetailAdminPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("trading:dossiers:read")
  const { id } = await params

  const dossier = await prisma.dossier.findUnique({
    where: { id },
    include: { user: true, vehicle: true, documents: { orderBy: { createdAt: "desc" } } },
  })
  if (!dossier || dossier.businessUnit !== BusinessUnit.TRADING) notFound()

  async function save(formData: FormData) {
    "use server"
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:dossiers:update")

    const newStatus = String(formData.get("status") || dossier.status) as DossierStatus
    const notes = String(formData.get("notes") || "")

    // Si le statut a changé, utiliser updateTradingDossierStatus pour mettre à jour la timeline
    if (newStatus !== dossier.status) {
      await updateTradingDossierStatus(id, newStatus, `Statut changé depuis la page de détail`)
    }

    // Mettre à jour les notes
    await prisma.dossier.update({
      where: { id },
      data: { notes: notes || null },
    })

    redirect(`/admin/trading/dossiers/${id}`)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Dossier #{dossier.id.slice(0, 8)}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Client: <span className="font-semibold text-slate-900 dark:text-slate-100">{dossier.user?.email ?? dossier.userId}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <PrintButton />
          <DossierShareButton dossierId={dossier.id} dossierStatus={dossier.status} />
        </div>
      </div>

      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Statut & Notes</h2>
        </div>
        <div className="p-6">
          <form action={save} className="space-y-5">
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Statut
                </label>
                <select
                  name="status"
                  defaultValue={dossier.status}
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_1rem_center] bg-no-repeat"
                >
                  {Object.values(DossierStatus).map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Véhicule associé
                </label>
                <div className="h-11 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-700/50 px-4 text-sm flex items-center text-slate-600 dark:text-slate-300">
                  {dossier.vehicle ? (
                    <span className="font-medium">{dossier.vehicle.brand} {dossier.vehicle.model}</span>
                  ) : (
                    <span className="text-slate-400 dark:text-slate-500 italic">Aucun véhicule</span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Notes internes
              </label>
              <textarea
                name="notes"
                defaultValue={dossier.notes ?? ""}
                placeholder="Ajoutez des notes sur ce dossier..."
                rows={6}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
              />
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-200 dark:border-slate-700">
              <SubmitButton label="Enregistrer les modifications" />
            </div>
          </form>
        </div>
      </div>

      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Documents</h2>
        </div>
        <div className="p-6">
          {dossier.documents.length ? (
            <div className="space-y-3">
              {dossier.documents.map((doc) => (
                <div key={doc.id} className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-700/50 p-4 hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-slate-300 dark:hover:border-slate-600 transition-all">
                  <div className="flex-1">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{doc.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {doc.type} · {new Date(doc.createdAt).toLocaleDateString("fr-FR", { 
                        day: 'numeric', 
                        month: 'long', 
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </div>
                  </div>
                  <a 
                    href={doc.url} 
                    target="_blank" 
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#2E3A5F] dark:text-[#5A6A8F] bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.2)] border border-[rgba(46,58,95,0.3)] dark:border-[rgba(62,78,111,0.4)] rounded-lg hover:bg-[rgba(46,58,95,0.15)] dark:hover:bg-[rgba(62,78,111,0.3)] hover:border-[rgba(46,58,95,0.4)] dark:hover:border-[rgba(62,78,111,0.5)] transition-all"
                  >
                    Ouvrir
                  </a>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-sm text-slate-400 dark:text-slate-500">Aucun document associé à ce dossier.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}



