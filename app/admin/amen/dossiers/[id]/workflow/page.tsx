import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import Link from "next/link"
import { BusinessUnit, DossierStep } from "@prisma/client"
import { ArrowLeft } from "lucide-react"
import { getWorkflowForAmenDossier } from "@/lib/workflow-engine"
import { DossierWorkflowBuilder } from "./_components/DossierWorkflowBuilder"

export const dynamic = 'force-dynamic'
export const revalidate = 0

export default async function DossierWorkflowPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("amen:dossiers:read")
  const { id } = await params

  const dossier = await prisma.dossier.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true } },
      vehicle: { select: { id: true, brand: true, model: true, year: true } },
      documents: { orderBy: { createdAt: "desc" } },
    },
  })

  if (!dossier || dossier.businessUnit !== BusinessUnit.AMEN) {
    return (
      <div className="space-y-6">
        <div className="text-center py-12">
          <p className="text-slate-500 dark:text-slate-400">Dossier introuvable</p>
          <Link href="/admin/amen/dossiers" className="text-amen-primary hover:text-amen-primary-dark mt-4 inline-block">
            Retour à la liste
          </Link>
        </div>
      </div>
    )
  }

  // Charger le workflow depuis les templates AMEN
  const workflowDef = await getWorkflowForAmenDossier(dossier.regimeType || undefined)
  
  // Calculer les étapes complétées depuis la timeline
  const timeline = (dossier.timeline as any) || []
  const completedSteps = Array.isArray(timeline)
    ? timeline
        .filter((event: any) => event.type === "step_completed" || event.status === "completed")
        .map((event: any) => event.step || event.currentStep)
        .filter(Boolean)
    : []

  // Calculer la progression
  const progress = workflowDef.steps.length > 0
    ? Math.round((completedSteps.length / workflowDef.steps.length) * 100)
    : 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-amen-primary to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
            Workflow - Dossier #{dossier.id.slice(0, 8)}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Suivi complet du dossier depuis le conseil jusqu&apos;à la livraison
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/admin/amen/dossiers/${id}/workflow/settings`}
            className="px-4 py-2 border border-amen-gray-dark dark:border-slate-600 rounded-lg text-sm font-medium text-amen-text-dark dark:text-slate-300 hover:bg-amen-bg-soft dark:hover:bg-slate-700"
          >
            Paramètres
          </Link>
          <Link
            href={`/admin/amen/dossiers/${id}`}
            className="px-4 py-2 border border-amen-gray-dark dark:border-slate-600 rounded-lg text-sm font-medium text-amen-text-dark dark:text-slate-300 hover:bg-amen-bg-soft dark:hover:bg-slate-700"
          >
            Retour aux détails
          </Link>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex gap-2 border-b border-amen-gray-dark dark:border-slate-700">
        <Link
          href={`/admin/amen/dossiers/${id}`}
          className="px-4 py-2 text-sm font-medium border-b-2 border-transparent hover:border-amen-primary text-amen-text-light dark:text-slate-400 hover:text-amen-primary"
        >
          Détails
        </Link>
        <Link
          href={`/admin/amen/dossiers/${id}/workflow`}
          className="px-4 py-2 text-sm font-medium border-b-2 border-amen-primary text-amen-primary"
        >
          Workflow
          {dossier.currentStep && (
            <span className="ml-2 px-2 py-0.5 text-xs bg-amen-primary/10 dark:bg-amen-primary/20 text-amen-primary rounded-full">
              {dossier.currentStep}
            </span>
          )}
        </Link>
      </div>

      {/* Indicateur de progression */}
      <div className="border border-amen-gray-dark dark:border-slate-700 bg-amen-bg-card dark:bg-slate-800 rounded-xl p-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-amen-text-dark dark:text-slate-100">Progression</span>
          <span className="text-sm font-semibold text-amen-text-dark dark:text-slate-100">{progress}%</span>
        </div>
        <div className="w-full bg-amen-gray-dark dark:bg-slate-700 rounded-full h-2">
          <div
            className="bg-gradient-to-r from-amen-primary to-amen-primary-dark h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="mt-2 text-xs text-amen-text-light dark:text-slate-400">
          Étape actuelle : <span className="font-semibold">{dossier.currentStep || "Non définie"}</span>
        </div>
      </div>

      {/* Workflow Builder */}
      <DossierWorkflowBuilder
        dossier={{
          id: dossier.id,
          currentStep: dossier.currentStep,
          completedSteps,
        }}
        workflowDef={workflowDef}
      />
    </div>
  )
}
