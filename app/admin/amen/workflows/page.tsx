import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import Link from "next/link"
import { DossierStep, RegimeType, RiskLevel, BusinessUnit, Prisma } from "@prisma/client"
import { CheckCircle2, Clock, AlertCircle, Filter, Search, Settings } from "lucide-react"
import { WorkflowActions } from "./WorkflowActions"

type DossierWithRelations = Prisma.DossierGetPayload<{
  include: {
    user: { select: { id: true; name: true; email: true } }
    vehicle: { select: { id: true; brand: true; model: true } }
  }
}>

// Liste des étapes de dossiers disponibles (pour le filtre)
const DOSSIER_STEPS = [
  DossierStep.CONSEIL,
  DossierStep.SOURCING,
  DossierStep.TRANSFERT,
  DossierStep.TRANSIT,
  DossierStep.HOMOLOGATION,
  DossierStep.LIVRAISON,
] as const

export default async function AmenWorkflowsDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  await requirePermission("amen:workflows:read")
  const params = await searchParams

  const stepFilter = params.step as DossierStep | undefined
  const regimeFilter = params.regime as RegimeType | undefined
  const search = params.search as string | undefined

  const dossiers: DossierWithRelations[] = await prisma.dossier.findMany({
    where: {
      businessUnit: BusinessUnit.AMEN,
      ...(stepFilter && { currentStep: stepFilter }),
      ...(regimeFilter && { regimeType: regimeFilter }),
      ...(search && {
        OR: [
          { user: { email: { contains: search } } },
          { user: { name: { contains: search } } },
          { vehicle: { brand: { contains: search } } },
          { vehicle: { model: { contains: search } } },
        ],
      }),
    },
    include: {
      user: { select: { id: true, name: true, email: true } },
      vehicle: { select: { id: true, brand: true, model: true } },
    },
    orderBy: {
      updatedAt: "desc",
    },
    take: 50,
  })

  // Statistiques
  const totalDossiers = await prisma.dossier.count({
    where: { businessUnit: BusinessUnit.AMEN },
  })
  const inProgress = await prisma.dossier.count({
    where: {
      businessUnit: BusinessUnit.AMEN,
      AND: [
        { currentStep: { not: null } },
        { currentStep: { not: DossierStep.LIVRAISON } },
      ],
    },
  })
  const completed = await prisma.dossier.count({
    where: {
      businessUnit: BusinessUnit.AMEN,
      currentStep: DossierStep.LIVRAISON,
    },
  })
  const withRisks = await prisma.dossier.count({
    where: {
      businessUnit: BusinessUnit.AMEN,
      riskLevel: { in: [RiskLevel.MEDIUM, RiskLevel.HIGH] },
    },
  })

  const getStepLabel = (step: DossierStep | null) => {
    if (!step) return "Non défini"
    const labels: Record<DossierStep, string> = {
      [DossierStep.CONSEIL]: "Conseil",
      [DossierStep.SOURCING]: "Sourcing",
      [DossierStep.TRANSFERT]: "Transfert",
      [DossierStep.TRANSIT]: "Transit",
      [DossierStep.HOMOLOGATION]: "Homologation",
      [DossierStep.LIVRAISON]: "Livraison",
    }
    return labels[step] || step
  }

  const getRegimeLabel = (regime: RegimeType | null) => {
    if (!regime) return "Standard"
    const labels: Record<RegimeType, string> = {
      [RegimeType.FCR]: "FCR",
      [RegimeType.ELECTRIC_HYBRID]: "Électrique/Hybride",
      [RegimeType.FAMILLE]: "Famille",
      [RegimeType.STANDARD]: "Standard",
    }
    return labels[regime] || regime
  }

  // Calculer la progression basée sur l'étape
  const getProgress = (step: DossierStep | null) => {
    if (!step) return 0
    const stepOrder = {
      [DossierStep.CONSEIL]: 1,
      [DossierStep.SOURCING]: 2,
      [DossierStep.TRANSFERT]: 3,
      [DossierStep.TRANSIT]: 4,
      [DossierStep.HOMOLOGATION]: 5,
      [DossierStep.LIVRAISON]: 6,
    }
    return Math.round((stepOrder[step] / 6) * 100)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-amen-primary to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
            Tableau de bord Workflows
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Vue d&apos;ensemble de tous les workflows de dossiers
          </p>
        </div>
        <Link
          href="/admin/amen/workflows/templates"
          className="px-4 py-2 bg-amen-primary hover:bg-amen-primary-dark text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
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
            {totalDossiers}
          </div>
        </div>
        <div className="border border-amen-primary/30 dark:border-amen-primary/40 bg-amen-primary/10 dark:bg-amen-primary/20 rounded-xl p-4">
          <div className="text-sm text-slate-600 dark:text-slate-400 flex items-center gap-1">
            <Clock className="h-4 w-4" />
            En cours
          </div>
          <div className="text-2xl font-bold text-amen-primary dark:text-amen-primary-light mt-1">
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
            À risque
          </div>
          <div className="text-2xl font-bold text-red-600 dark:text-red-400 mt-1">
            {withRisks}
          </div>
        </div>
      </div>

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
                placeholder="Client, véhicule..."
                defaultValue={search}
                className="w-full pl-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-amen-primary/20"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Régime
            </label>
            <select
              name="regime"
              defaultValue={regimeFilter || ""}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-amen-primary/20"
            >
              <option value="">Tous</option>
              <option value={RegimeType.FCR}>FCR</option>
              <option value={RegimeType.ELECTRIC_HYBRID}>Électrique/Hybride</option>
              <option value={RegimeType.FAMILLE}>Famille</option>
              <option value={RegimeType.STANDARD}>Standard</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Étape actuelle
            </label>
            <select
              name="step"
              defaultValue={stepFilter || ""}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-amen-primary/20"
            >
              <option value="">Toutes</option>
              {DOSSIER_STEPS.map((step) => (
                <option key={step} value={step}>
                  {getStepLabel(step)}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3 flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 bg-amen-primary hover:bg-amen-primary-dark text-white rounded-lg font-medium transition-colors"
            >
              Appliquer les filtres
            </button>
            <Link
              href="/admin/amen/workflows"
              className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Réinitialiser
            </Link>
          </div>
        </form>
      </div>

      {/* Liste des workflows (dossiers) */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-700/50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase">
                  Dossier
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase">
                  Client
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase">
                  Régime
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase">
                  Étape actuelle
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase">
                  Progression
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase">
                  Risque
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {dossiers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                    Aucun dossier trouvé
                  </td>
                </tr>
              ) : (
                dossiers.map((dossier) => {
                  const progress = getProgress(dossier.currentStep)
                  const riskColor = dossier.riskLevel === RiskLevel.HIGH 
                    ? "text-red-600 dark:text-red-400" 
                    : dossier.riskLevel === RiskLevel.MEDIUM
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-slate-400"

                  return (
                    <tr
                      key={dossier.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {dossier.id.slice(0, 8)}...
                        </div>
                        {dossier.vehicle && (
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {dossier.vehicle.brand} {dossier.vehicle.model}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm text-slate-900 dark:text-slate-100">
                          {dossier.user.name || dossier.user.email}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {dossier.user.email}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-1 rounded text-xs font-medium bg-amen-primary/10 text-amen-primary dark:bg-amen-primary/20 dark:text-amen-primary-light">
                          {getRegimeLabel(dossier.regimeType)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {dossier.currentStep === DossierStep.LIVRAISON ? (
                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                          ) : (
                            <Clock className="h-4 w-4 text-amen-primary" />
                          )}
                          <span className="text-sm text-slate-900 dark:text-slate-100">
                            {getStepLabel(dossier.currentStep)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-slate-200 dark:bg-slate-700 rounded-full h-2 max-w-[100px]">
                            <div
                              className="bg-amen-primary h-2 rounded-full transition-all"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                          <span className="text-xs text-slate-600 dark:text-slate-400">{progress}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {dossier.riskLevel && dossier.riskLevel !== RiskLevel.LOW ? (
                          <span className={`px-2 py-1 rounded text-xs font-medium ${riskColor}`}>
                            {dossier.riskLevel}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <WorkflowActions dossierId={dossier.id} />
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
