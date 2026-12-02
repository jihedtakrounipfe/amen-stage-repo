import { notFound } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit } from "@prisma/client"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { RegimeBadge } from "../../_components/RegimeBadge"
import { ArrowLeft } from "lucide-react"
import Link from "next/link"

export const dynamic = 'force-dynamic'

export default async function AmenDossierDetailAdminPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("amen:dossiers:read")
  const { id } = await params

  const dossier = await prisma.dossier.findUnique({
    where: { id },
    include: { 
      user: { select: { id: true, name: true, email: true } },
      vehicle: { select: { id: true, brand: true, model: true, year: true } },
      partner: { select: { id: true, name: true, type: true } },
    },
  })
  if (!dossier || dossier.businessUnit !== BusinessUnit.AMEN) notFound()

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-amen-primary to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
            Dossier #{dossier.id.slice(0, 8)}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Détails du dossier
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/admin/amen/dossiers/${id}/edit`}
            className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Éditer
          </Link>
          <Link
            href="/admin/amen/dossiers"
            className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Retour
          </Link>
        </div>
      </div>

      <div className="flex gap-2 border-b border-amen-gray-dark dark:border-slate-700">
        <Link
          href={`/admin/amen/dossiers/${id}`}
          className="px-4 py-2 text-sm font-medium border-b-2 border-amen-primary text-amen-primary"
        >
          Détails
        </Link>
        <Link
          href={`/admin/amen/dossiers/${id}/workflow`}
          className="px-4 py-2 text-sm font-medium border-b-2 border-transparent hover:border-amen-primary text-amen-text-light dark:text-slate-400 hover:text-amen-primary"
        >
          Workflow
          {dossier.currentStep && (
            <span className="ml-2 px-2 py-0.5 text-xs bg-amen-primary/10 dark:bg-amen-primary/20 text-amen-primary rounded-full">
              {dossier.currentStep}
            </span>
          )}
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="border border-amen-gray-dark dark:border-slate-700 bg-amen-bg-card dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-amen-text-dark dark:text-slate-100 mb-4">
            Informations générales
          </h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-amen-text-light dark:text-slate-400">Client</dt>
              <dd className="text-sm text-amen-text-dark dark:text-slate-100">
                {dossier.user?.name || dossier.user?.email || dossier.userId}
              </dd>
            </div>
            {dossier.vehicle && (
              <div>
                <dt className="text-sm font-medium text-amen-text-light dark:text-slate-400">Véhicule</dt>
                <dd className="text-sm text-amen-text-dark dark:text-slate-100">
                  {dossier.vehicle.brand} {dossier.vehicle.model} {dossier.vehicle.year}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-sm font-medium text-amen-text-light dark:text-slate-400">Régime</dt>
              <dd>
                <RegimeBadge regime={dossier.regimeType} />
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-amen-text-light dark:text-slate-400">Statut</dt>
              <dd>
                <Badge className="bg-amen-primary/10 dark:bg-amen-primary/20 text-amen-primary">
                  {dossier.status}
                </Badge>
              </dd>
            </div>
            {dossier.partner && (
              <div>
                <dt className="text-sm font-medium text-amen-text-light dark:text-slate-400">Partenaire logistique</dt>
                <dd className="text-sm text-amen-text-dark dark:text-slate-100">
                  {dossier.partner.name} ({dossier.partner.type})
                </dd>
              </div>
            )}
            <div>
              <dt className="text-sm font-medium text-amen-text-light dark:text-slate-400">Date de création</dt>
              <dd className="text-sm text-amen-text-dark dark:text-slate-100">
                {new Date(dossier.createdAt).toLocaleDateString("fr-FR")}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-amen-text-light dark:text-slate-400">Dernière mise à jour</dt>
              <dd className="text-sm text-amen-text-dark dark:text-slate-100">
                {new Date(dossier.updatedAt).toLocaleDateString("fr-FR", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit"
                })}
              </dd>
            </div>
          </dl>
        </div>

        <div className="border border-amen-gray-dark dark:border-slate-700 bg-amen-bg-card dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-amen-text-dark dark:text-slate-100 mb-4">
            Étape actuelle
          </h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-amen-text-light dark:text-slate-400">Étape du parcours</dt>
              <dd className="text-sm text-amen-text-dark dark:text-slate-100">
                {dossier.currentStep || "Non définie"}
              </dd>
            </div>
            {dossier.notes && (
              <div>
                <dt className="text-sm font-medium text-amen-text-light dark:text-slate-400">Notes</dt>
                <dd className="text-sm text-amen-text-dark dark:text-slate-100 whitespace-pre-wrap">
                  {dossier.notes}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>
    </div>
  )
}
