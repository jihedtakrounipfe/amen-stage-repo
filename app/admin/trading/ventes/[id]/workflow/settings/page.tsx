import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { redirect } from "next/navigation"
import Link from "next/link"
import { updateSaleWorkflow } from "@/app/actions/sale-workflow"
import { Incoterm } from "@prisma/client"
import { getWorkflowForSaleType, getWorkflowForSaleTypeSync } from "@/lib/workflow-engine"

const incotermLabels: Record<Incoterm, string> = {
  FOB: "FOB - Free On Board",
  CIF: "CIF - Cost, Insurance and Freight",
  EXW: "EXW - Ex Works",
  DDP: "DDP - Delivered Duty Paid",
  CFR: "CFR - Cost and Freight",
  FCA: "FCA - Free Carrier",
  CIP: "CIP - Carriage and Insurance Paid To",
  DAP: "DAP - Delivered At Place",
  DPU: "DPU - Delivered at Place Unloaded",
}

const incotermDescriptions: Record<Incoterm, string> = {
  FOB: "Le vendeur livre la marchandise à bord du navire désigné par l'acheteur. Les risques et coûts passent à l'acheteur une fois la marchandise chargée.",
  CIF: "Le vendeur paie les coûts et l'assurance jusqu'au port de destination. Les risques passent à l'acheteur une fois la marchandise chargée.",
  EXW: "Le vendeur met la marchandise à disposition à son établissement. L'acheteur supporte tous les coûts et risques à partir de ce point.",
  DDP: "Le vendeur supporte tous les coûts et risques jusqu'à la livraison au lieu de destination, y compris les droits de douane.",
  CFR: "Le vendeur paie les coûts jusqu'au port de destination. Les risques passent à l'acheteur une fois la marchandise chargée. L'assurance est à la charge de l'acheteur.",
  FCA: "Le vendeur livre la marchandise au transporteur désigné par l'acheteur. Les risques passent à l'acheteur à ce moment.",
  CIP: "Le vendeur paie les coûts de transport et l'assurance jusqu'au lieu de destination convenu. Les risques passent à l'acheteur une fois la marchandise remise au premier transporteur.",
  DAP: "Le vendeur livre la marchandise au lieu de destination convenu, prête au déchargement. Les droits de douane sont à la charge de l'acheteur.",
  DPU: "Le vendeur livre la marchandise au lieu de destination convenu, déchargée. Les droits de douane sont à la charge de l'acheteur.",
}

export default async function WorkflowSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("trading:ventes:update")
  const { id } = await params

  const sale = await prisma.sale.findUnique({
    where: { id },
    include: {
      workflow: true,
      client: { select: { id: true, name: true, email: true } },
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

  async function updateSettings(formData: FormData) {
    "use server"
    const incoterm = formData.get("incoterm") as Incoterm | null
    const inspectionRequested = formData.get("inspectionRequested") === "on"

    // Créer une action pour mettre à jour les paramètres du workflow
    const result = await updateSaleWorkflow(sale.workflow!.id, {
      incoterm: incoterm || undefined,
      inspectionRequested,
    })

    if (result.success) {
      redirect(`/admin/trading/ventes/${id}/workflow`)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Configuration du workflow - {sale.saleNumber}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Paramètres et options du workflow
          </p>
        </div>
        <Link
          href={`/admin/trading/ventes/${id}/workflow`}
          className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Retour au workflow
        </Link>
      </div>

      <form action={updateSettings} className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6 space-y-6">
        <div>
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Incoterm
          </label>
          <select
            name="incoterm"
            id="incoterm-select"
            className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
            defaultValue={sale.workflow.incoterm || ""}
          >
            <option value="">Non spécifié</option>
            {Object.entries(incotermLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Les Incoterms définissent les responsabilités et les coûts entre l&apos;acheteur et le
            vendeur.
          </p>
          {sale.workflow.incoterm && (
            <div className="mt-3 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
              <p className="text-sm text-blue-900 dark:text-blue-200">
                {incotermDescriptions[sale.workflow.incoterm]}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            name="inspectionRequested"
            id="inspectionRequested"
            defaultChecked={sale.workflow.inspectionRequested}
            className="h-4 w-4 rounded border-slate-300 text-[#3E4E6F] focus:ring-[#3E4E6F]"
          />
          <label
            htmlFor="inspectionRequested"
            className="text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Inspection demandée par le client
          </label>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 -mt-4">
          Si activé, les étapes d&apos;inspection seront incluses dans le workflow.
        </p>

        <div className="flex gap-3 pt-4">
          <button
            type="submit"
            className="px-6 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white rounded-lg font-medium transition-colors"
          >
            Enregistrer les paramètres
          </button>
          <Link
            href={`/admin/trading/ventes/${id}/workflow`}
            className="px-6 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Annuler
          </Link>
        </div>
      </form>

      {/* Prévisualisation du workflow */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
          Prévisualisation du workflow
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
          Type de vente: <span className="font-semibold">{sale.saleType}</span>
        </p>
        <div className="space-y-2">
          {(await getWorkflowForSaleType(sale.saleType, sale.businessUnit)).steps
            ?.filter((step) => {
              // Filtrer les étapes d'inspection si non demandées
              if (!sale.workflow.inspectionRequested) {
                return (
                  step.step !== "INSPECTION_REQUESTED" && step.step !== "INSPECTION_COMPLETED"
                )
              }
              return true
            })
            .map((step, index) => (
              <div
                key={step.step}
                className="flex items-start gap-3 p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg"
              >
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-[rgba(46,58,95,0.15)] dark:bg-[rgba(62,78,111,0.2)] flex items-center justify-center text-xs font-semibold text-[#2E3A5F] dark:text-[#5A6A8F]">
                  {index + 1}
                </div>
                <div className="flex-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {step.label}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">{step.description}</div>
                  {step.optional && (
                    <span className="inline-block mt-1 px-2 py-0.5 bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400 text-xs rounded">
                      Optionnel
                    </span>
                  )}
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  )
}

