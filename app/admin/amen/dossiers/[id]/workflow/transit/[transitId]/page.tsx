import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import Link from "next/link"
import { MapPin, Calendar, FileText, ArrowLeft } from "lucide-react"
// TransitType peut ne pas être exporté par Prisma Client
type TransitType = "INSPECTION" | "COMPLIANCE" | "STORAGE" | "OTHER"
import { addWorkflowDocument } from "@/app/actions/sale-workflow"
import { DocumentType } from "@prisma/client"
import { WorkflowStep } from "@/lib/prisma-enums"

const transitTypeLabels: Record<TransitType, string> = {
  INSPECTION: "Inspection",
  COMPLIANCE: "Conformité",
  STORAGE: "Stockage",
  OTHER: "Autre",
}

export default async function TransitDetailPage({
  params,
}: {
  params: Promise<{ id: string; transitId: string }>
}) {
  await requirePermission("trading:ventes:read")
  const { id, transitId } = await params

  const sale = await prisma.sale.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, name: true, email: true } },
      workflow: {
        include: {
          documents: {
            orderBy: { createdAt: "desc" },
          },
        },
      },
    },
  })

  if (!sale || !sale.workflow) {
    return (
      <div className="space-y-6">
        <div className="text-center py-12">
          <p className="text-slate-500 dark:text-slate-400">Vente ou workflow introuvable</p>
          <Link
            href={`/admin/trading/ventes/${id}/workflow`}
            className="text-[#3E4E6F] hover:text-[#2E3A5F] mt-4 inline-block"
          >
            Retour au workflow
          </Link>
        </div>
      </div>
    )
  }

  const intermediateTransit = Array.isArray(sale.workflow.intermediateTransit)
    ? (sale.workflow.intermediateTransit as any[])
    : []

  const transit = intermediateTransit.find((t: any) => t.id === transitId)

  if (!transit) {
    return (
      <div className="space-y-6">
        <div className="text-center py-12">
          <p className="text-slate-500 dark:text-slate-400">Transit introuvable</p>
          <Link
            href={`/admin/trading/ventes/${id}/workflow`}
            className="text-[#3E4E6F] hover:text-[#2E3A5F] mt-4 inline-block"
          >
            Retour au workflow
          </Link>
        </div>
      </div>
    )
  }

  const isActive = !transit.endDate || new Date(transit.endDate) > new Date()
  const transitDocuments = sale.workflow.documents?.filter((doc: any) =>
    transit.documents?.includes(doc.url)
  ) || []

  async function uploadDocument(formData: FormData) {
    "use server"
    const file = formData.get("file") as File
    if (!file) return

    await addWorkflowDocument(sale.workflow!.id, {
      step: WorkflowStep.INTERMEDIATE_TRANSIT,
      documentType: DocumentType.OTHER,
      file,
      name: file.name,
      notes: `Document pour transit ${transit.location}`,
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Transit Intermédiaire - {transit.location}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Détails et suivi du transit
          </p>
        </div>
        <Link
          href={`/admin/trading/ventes/${id}/workflow`}
          className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour au workflow
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Informations principales */}
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Informations
          </h2>
          <div className="space-y-3">
            <div>
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400 flex items-center gap-2 mb-1">
                <MapPin className="h-4 w-4" />
                Localisation
              </span>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{transit.location}</p>
            </div>
            <div>
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400 flex items-center gap-2 mb-1">
                Type
              </span>
              <p className="text-sm text-slate-900 dark:text-slate-100">
                {transitTypeLabels[transit.type as TransitType]}
              </p>
            </div>
            <div>
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400 flex items-center gap-2 mb-1">
                <Calendar className="h-4 w-4" />
                Période
              </span>
              <p className="text-sm text-slate-900 dark:text-slate-100">
                Du {new Date(transit.startDate).toLocaleDateString("fr-FR", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
                {transit.endDate &&
                  ` au ${new Date(transit.endDate).toLocaleDateString("fr-FR", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}`}
              </p>
            </div>
            <div>
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-1 block">
                Statut
              </span>
              <span
                className={`px-2 py-1 rounded text-sm font-semibold ${
                  isActive
                    ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                    : "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300"
                }`}
              >
                {isActive ? "Actif" : "Terminé"}
              </span>
            </div>
            {transit.reason && (
              <div>
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-1 block">
                  Raison / Description
                </span>
                <p className="text-sm text-slate-900 dark:text-slate-100">{transit.reason}</p>
              </div>
            )}
          </div>
        </div>

        {/* Documents */}
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Documents ({transitDocuments.length})
          </h2>

          {transitDocuments.length > 0 ? (
            <div className="space-y-2 mb-4">
              {transitDocuments.map((doc: any) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between p-2 bg-slate-50 dark:bg-slate-700 rounded"
                >
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-slate-500" />
                    <span className="text-sm text-slate-900 dark:text-slate-100">{doc.name}</span>
                  </div>
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F]"
                  >
                    Voir
                  </a>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
              Aucun document associé à ce transit
            </p>
          )}

          <form action={uploadDocument} className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Ajouter un document
              </label>
              <input
                type="file"
                name="file"
                required
                accept=".pdf,.jpg,.jpeg,.png"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
              />
            </div>
            <button
              type="submit"
              className="w-full px-4 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
            >
              <FileText className="h-4 w-4" />
              Uploader
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

