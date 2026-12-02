import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import Link from "next/link"
import { SaleType, PaymentStatus } from "@prisma/client"
import { CheckCircle2, Clock, AlertCircle, Filter, Search, Settings } from "lucide-react"
import { WorkflowActions } from "./WorkflowActions"

// Liste des steps disponibles (pour le filtre)
const WORKFLOW_STEPS = [
  "ORDER_PLACED",
  "PAYMENT_TERMS_SET",
  "CLIENT_PAYMENT_RECEIVED",
  "SUPPLIER_PAYMENT_SENT",
  "SUPPLIER_INVOICE_RECEIVED",
  "SUPPLIER_DOCUMENTS_RECEIVED",
  "BL_PREPARED_FOR_SUPPLIER",
  "INSPECTION_REQUESTED",
  "INSPECTION_COMPLETED",
  "BL_PREPARED",
  "BL_AMENDED",
  "BL_CHANGED_FOR_CLIENT",
  "DOCUMENTS_RECEIVED",
  "PAYMENT_RECEIVED",
  "INVOICE_ISSUED",
  "INVOICE_ISSUED_TO_CLIENT",
  "PORT_ARRIVAL",
  "INTERMEDIATE_TRANSIT",
  "CUSTOMS_CLEARANCE",
  "HOMOLOGATION",
  "LOGISTICS_STARTED",
  "COMPLETED",
] as const

export default async function WorkflowsDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  await requirePermission("trading:ventes:read")
  const params = await searchParams

  const stepFilter = params.step as string | undefined
  const saleTypeFilter = params.saleType as SaleType | undefined
  const search = params.search as string | undefined

  const workflows = await prisma.saleWorkflow.findMany({
    where: {
      ...(stepFilter && { currentStep: stepFilter }),
      ...(saleTypeFilter && {
        sale: {
          saleType: saleTypeFilter,
        },
      }),
      ...(search && {
        OR: [
          {
            sale: {
              saleNumber: { contains: search },
            },
          },
          {
            sale: {
              client: {
                name: { contains: search },
              },
            },
          },
        ],
      }),
    },
    include: {
      sale: {
        include: {
          client: { select: { id: true, name: true, email: true } },
        },
      },
      issues: {
        where: {
          status: { in: ["OPEN", "IN_PROGRESS"] },
        },
      },
    },
    orderBy: {
      updatedAt: "desc",
    },
    take: 50,
  })

  // Statistiques
  const totalWorkflows = await prisma.saleWorkflow.count()
  const inProgress = await prisma.saleWorkflow.count({
    where: {
      currentStep: { not: "COMPLETED" },
    },
  })
  const completed = await prisma.saleWorkflow.count({
    where: {
      currentStep: "COMPLETED",
    },
  })
  const withIssues = await prisma.saleWorkflow.count({
    where: {
      issues: {
        some: {
          status: { in: ["OPEN", "IN_PROGRESS"] },
        },
      },
    },
  })

  // Alertes - workflows avec paiements en retard
  const overduePaymentWorkflows = workflows.filter((wf) => {
    const clientStatus = wf.clientPaymentStatus
    const schedule = Array.isArray(wf.paymentSchedule) ? wf.paymentSchedule : []
    return (
      (clientStatus === PaymentStatus.OVERDUE ||
        schedule.some((s: any) => {
          if (s.status === "PAID") return false
          const dueDate = new Date(s.dueDate)
          return dueDate < new Date()
        })) &&
      wf.currentStep !== "COMPLETED"
    )
  })

  const getStepLabel = (step: string) => {
    const labels: Record<string, string> = {
      ORDER_PLACED: "Commande passée",
      PAYMENT_TERMS_SET: "Conditions de paiement",
      CLIENT_PAYMENT_RECEIVED: "Paiement client",
      SUPPLIER_PAYMENT_SENT: "Paiement fournisseur",
      SUPPLIER_INVOICE_RECEIVED: "Facture fournisseur",
      SUPPLIER_DOCUMENTS_RECEIVED: "Documents fournisseur",
      BL_PREPARED_FOR_SUPPLIER: "B/L fournisseur",
      INSPECTION_REQUESTED: "Inspection demandée",
      INSPECTION_COMPLETED: "Inspection terminée",
      BL_PREPARED: "B/L préparé",
      BL_AMENDED: "B/L modifié",
      BL_CHANGED_FOR_CLIENT: "B/L client",
      DOCUMENTS_RECEIVED: "Documents reçus",
      PAYMENT_RECEIVED: "Paiement reçu",
      INVOICE_ISSUED: "Facture émise",
      INVOICE_ISSUED_TO_CLIENT: "Facture client",
      PORT_ARRIVAL: "Arrivée au port",
      INTERMEDIATE_TRANSIT: "Transit intermédiaire",
      CUSTOMS_CLEARANCE: "Dédouanement",
      HOMOLOGATION: "Homologation",
      LOGISTICS_STARTED: "Logistique démarrée",
      COMPLETED: "Terminé",
    }
    return labels[step] || step
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Tableau de bord Workflows
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Vue d&apos;ensemble de tous les workflows de vente
          </p>
        </div>
        <Link
          href="/admin/trading/workflows/templates"
          className="px-4 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
        >
          <Settings className="h-4 w-4" />
          Gérer les templates
        </Link>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-4">
          <div className="text-sm text-slate-600 dark:text-slate-400">Total</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
            {totalWorkflows}
          </div>
        </div>
        <div className="border border-[rgba(46,58,95,0.3)] dark:border-[rgba(62,78,111,0.4)] bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.1)] rounded-xl p-4">
          <div className="text-sm text-slate-600 dark:text-slate-400 flex items-center gap-1">
            <Clock className="h-4 w-4" />
            En cours
          </div>
          <div className="text-2xl font-bold text-[#3E4E6F] dark:text-[#5A6A8F] mt-1">
            {inProgress}
          </div>
        </div>
        <div className="border border-green-200 dark:border-green-800 bg-green-50/30 dark:bg-green-900/10 rounded-xl p-4">
          <div className="text-sm text-slate-600 dark:text-slate-400 flex items-center gap-1">
            <CheckCircle2 className="h-4 w-4" />
            Terminés
          </div>
          <div className="text-2xl font-bold text-green-600 dark:text-green-400 mt-1">
            {completed}
          </div>
        </div>
        <div className="border border-red-200 dark:border-red-800 bg-red-50/30 dark:bg-red-900/10 rounded-xl p-4">
          <div className="text-sm text-slate-600 dark:text-slate-400 flex items-center gap-1">
            <AlertCircle className="h-4 w-4" />
            Avec problèmes
          </div>
          <div className="text-2xl font-bold text-red-600 dark:text-red-400 mt-1">
            {withIssues}
          </div>
        </div>
      </div>

      {/* Alertes */}
      {overduePaymentWorkflows.length > 0 && (
        <div className="border border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-900/20 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <AlertCircle className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            <h3 className="font-semibold text-orange-900 dark:text-orange-100">
              Paiements en retard ({overduePaymentWorkflows.length})
            </h3>
          </div>
          <div className="space-y-2">
            {overduePaymentWorkflows.slice(0, 5).map((wf) => (
              <Link
                key={wf.id}
                href={`/admin/trading/ventes/${wf.saleId}/workflow/payments`}
                className="block p-2 bg-white dark:bg-slate-800 rounded hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {wf.sale.saleNumber}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  {wf.sale.client.name} • {getStepLabel(wf.currentStep)}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Filtres */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-4">
        <div className="flex items-center gap-2 mb-4">
          <Filter className="h-4 w-4 text-slate-500" />
          <h3 className="font-semibold text-slate-900 dark:text-slate-100">Filtres</h3>
        </div>
        <form method="get" className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Recherche
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                name="search"
                placeholder="Numéro de vente, client..."
                defaultValue={search}
                className="w-full pl-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Type de vente
            </label>
            <select
              name="saleType"
              defaultValue={saleTypeFilter || ""}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
            >
              <option value="">Tous</option>
              <option value="DIRECTE">Directe</option>
              <option value="TRIANGULAIRE">Triangulaire</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Étape actuelle
            </label>
            <select
              name="step"
              defaultValue={stepFilter || ""}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)]"
            >
              <option value="">Toutes</option>
              {WORKFLOW_STEPS.map((step) => (
                <option key={step} value={step}>
                  {getStepLabel(step)}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3 flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white rounded-lg font-medium transition-colors"
            >
              Appliquer les filtres
            </button>
            <Link
              href="/admin/trading/workflows"
              className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Réinitialiser
            </Link>
          </div>
        </form>
      </div>

      {/* Liste des workflows */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-700/50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase">
                  Vente
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase">
                  Client
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase">
                  Type
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase">
                  Étape actuelle
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase">
                  Progression
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase">
                  Problèmes
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {workflows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                    Aucun workflow trouvé
                  </td>
                </tr>
              ) : (
                workflows.map((wf) => {
                  const completedSteps = Array.isArray(wf.completedSteps)
                    ? (wf.completedSteps as string[])
                    : []
                  const progress = Math.round((completedSteps.length / 20) * 100) // Approximation

                  return (
                    <tr
                      key={wf.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {wf.sale.saleNumber}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {wf.sale.amount.toLocaleString("fr-FR", {
                            style: "currency",
                            currency: wf.sale.currency || "USD",
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm text-slate-900 dark:text-slate-100">
                          {wf.sale.client.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {wf.sale.client.email}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-1 rounded text-xs font-medium ${
                            wf.sale.saleType === "TRIANGULAIRE"
                              ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                              : "bg-[rgba(46,58,95,0.15)] text-[#2E3A5F] dark:bg-[rgba(62,78,111,0.2)] dark:text-[#5A6A8F]"
                          }`}
                        >
                          {wf.sale.saleType}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {wf.currentStep === "COMPLETED" ? (
                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                          ) : (
                            <Clock className="h-4 w-4 text-[#3E4E6F]" />
                          )}
                          <span className="text-sm text-slate-900 dark:text-slate-100">
                            {getStepLabel(wf.currentStep)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-slate-200 dark:bg-slate-700 rounded-full h-2 max-w-[100px]">
                            <div
                              className="bg-[#3E4E6F] h-2 rounded-full transition-all"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                          <span className="text-xs text-slate-600 dark:text-slate-400">{progress}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {wf.issues.length > 0 ? (
                          <span className="px-2 py-1 bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 rounded text-xs font-medium">
                            {wf.issues.length}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <WorkflowActions saleId={wf.saleId} />
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

