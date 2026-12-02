import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { updateWorkflowIssue } from "@/app/actions/sale-workflow"
import { redirect } from "next/navigation"
import Link from "next/link"
import { IssueType, IssueSeverity, IssueStatus } from "@prisma/client"
import { WorkflowStep } from "@/lib/prisma-enums"

const typeLabels: Record<IssueType, string> = {
  DELAY: "Retard",
  MISSING_DOCUMENT: "Document manquant",
  INCORRECT_DOCUMENT: "Document incorrect",
  QUALITY_ISSUE: "Problème de qualité",
  CUSTOMS_BLOCK: "Blocage douanier",
  TRANSPORT_ISSUE: "Problème de transport",
  OTHER: "Autre",
}

const severityLabels: Record<IssueSeverity, string> = {
  LOW: "Faible",
  MEDIUM: "Moyen",
  HIGH: "Élevé",
  CRITICAL: "Critique",
}

const statusLabels: Record<IssueStatus, string> = {
  OPEN: "Ouvert",
  IN_PROGRESS: "En cours",
  RESOLVED: "Résolu",
  CLOSED: "Fermé",
}

const stepLabels: Partial<Record<WorkflowStep, string>> = {
  ORDER_PLACED: "Commande passée",
  PAYMENT_TERMS_SET: "Conditions de paiement définies",
  CLIENT_PAYMENT_RECEIVED: "Paiement client reçu",
  SUPPLIER_PAYMENT_SENT: "Paiement fournisseur envoyé",
  SUPPLIER_INVOICE_RECEIVED: "Facture fournisseur reçue",
  SUPPLIER_DOCUMENTS_RECEIVED: "Documents fournisseur reçus",
  BL_PREPARED_FOR_SUPPLIER: "B/L préparé pour fournisseur",
  INSPECTION_REQUESTED: "Inspection demandée",
  INSPECTION_COMPLETED: "Inspection terminée",
  BL_PREPARED: "Bill of Lading préparé",
  BL_AMENDED: "Bill of Lading modifié",
  BL_CHANGED_FOR_CLIENT: "B/L changé pour client",
  DOCUMENTS_RECEIVED: "Documents reçus",
  PAYMENT_RECEIVED: "Paiement reçu",
  INVOICE_ISSUED: "Facture émise",
  INVOICE_ISSUED_TO_CLIENT: "Facture émise au client",
  PORT_ARRIVAL: "Arrivée au port",
  INTERMEDIATE_TRANSIT: "Transit intermédiaire",
  CUSTOMS_CLEARANCE: "Dédouanement",
  HOMOLOGATION: "Homologation",
  LOGISTICS_STARTED: "Logistique démarrée",
  COMPLETED: "Terminé",
}

export default async function IssueDetailPage({
  params,
}: {
  params: Promise<{ id: string; issueId: string }>
}) {
  await requirePermission("trading:ventes:update")
  const { id, issueId } = await params

  const sale = await prisma.sale.findUnique({
    where: { id },
    include: {
      workflow: {
        include: {
          issues: {
            where: { id: issueId },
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

  const issue = sale.workflow.issues[0]
  if (!issue) {
    return (
      <div className="space-y-6">
        <div className="text-center py-12">
          <p className="text-slate-500 dark:text-slate-400">Problème introuvable</p>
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

  async function updateIssue(formData: FormData) {
    "use server"
    const status = formData.get("status") as IssueStatus
    const resolution = String(formData.get("resolution") || "")

    const result = await updateWorkflowIssue(issueId, {
      status: status || undefined,
      resolution: resolution || undefined,
    })

    if (result.success) {
      redirect(`/admin/trading/ventes/${id}/workflow`)
    }
  }

  const severityColors: Record<IssueSeverity, string> = {
    LOW: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
    MEDIUM: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
    HIGH: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
    CRITICAL: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
  }

  const statusColors: Record<IssueStatus, string> = {
    OPEN: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
    IN_PROGRESS: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
    RESOLVED: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
    CLOSED: "bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-400",
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Problème - {issue.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Détails et résolution du problème
          </p>
        </div>
        <Link
          href={`/admin/trading/ventes/${id}/workflow`}
          className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Retour au workflow
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Informations du problème */}
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Informations
          </h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Titre</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">{issue.title}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Description</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
                {issue.description}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Type</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">
                {typeLabels[issue.type]}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Sévérité</dt>
              <dd>
                <span
                  className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${severityColors[issue.severity]}`}
                >
                  {severityLabels[issue.severity]}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Statut</dt>
              <dd>
                <span
                  className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${statusColors[issue.status]}`}
                >
                  {statusLabels[issue.status]}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Étape concernée</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">
                {stepLabels[issue.step]}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Créé le</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">
                {new Date(issue.createdAt).toLocaleString("fr-FR")}
              </dd>
            </div>
            {issue.resolvedAt && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Résolu le</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {new Date(issue.resolvedAt).toLocaleString("fr-FR")}
                </dd>
              </div>
            )}
          </dl>
        </div>

        {/* Résolution */}
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Résolution
          </h2>
          {issue.resolution ? (
            <div className="space-y-4">
              <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                  {issue.resolution}
                </p>
              </div>
              {issue.status !== IssueStatus.CLOSED && (
                <form action={updateIssue} className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Nouveau statut
                    </label>
                    <select
                      name="status"
                      className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                      defaultValue={issue.status}
                    >
                      <option value={IssueStatus.OPEN}>Ouvert</option>
                      <option value={IssueStatus.IN_PROGRESS}>En cours</option>
                      <option value={IssueStatus.RESOLVED}>Résolu</option>
                      <option value={IssueStatus.CLOSED}>Fermé</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="w-full px-4 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white rounded-lg font-medium transition-colors"
                  >
                    Mettre à jour le statut
                  </button>
                </form>
              )}
            </div>
          ) : (
            <form action={updateIssue} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Résolution
                </label>
                <textarea
                  name="resolution"
                  rows={6}
                  required
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  placeholder="Décrivez la résolution du problème..."
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Statut
                </label>
                <select
                  name="status"
                  required
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  defaultValue={IssueStatus.RESOLVED}
                >
                  <option value={IssueStatus.RESOLVED}>Résolu</option>
                  <option value={IssueStatus.CLOSED}>Fermé</option>
                </select>
              </div>
              <button
                type="submit"
                className="w-full px-4 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white rounded-lg font-medium transition-colors"
              >
                Résoudre le problème
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

