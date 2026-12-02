import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import Link from "next/link"
import { IssueTracker } from "./_components/IssueTracker"
import { AmenSyncButton } from "./_components/AmenSyncButton"
import { NotifyAmenButton } from "./_components/NotifyAmenButton"
import { WorkflowBuilder } from "./_components/WorkflowBuilder"
import { WorkflowNotifications } from "./_components/WorkflowNotifications"
import { WorkflowImageUpload } from "./_components/WorkflowImageUpload"
import { WorkflowStep } from "@/lib/prisma-enums"
import { getSessionUser } from "@/lib/rbac"
import { getWorkflowForSaleType, getWorkflowForSaleTypeSync } from "@/lib/workflow-engine"

// Désactiver le cache pour forcer le rechargement des composants
export const dynamic = 'force-dynamic'
export const revalidate = 0

export default async function SaleWorkflowPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("trading:ventes:read")
  const { id } = await params

  const sale = await prisma.sale.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, name: true, email: true } },
      vehicle: { select: { id: true, brand: true, model: true, year: true } },
      product: { select: { id: true, name: true, type: true } },
      workflow: {
        include: {
          issues: {
            where: {
              status: { in: ["OPEN", "IN_PROGRESS"] },
            },
            orderBy: { createdAt: "desc" },
          },
          documents: {
            orderBy: { createdAt: "desc" },
          },
        },
      },
    },
  })

  if (!sale) {
    return (
      <div className="space-y-6">
        <div className="text-center py-12">
          <p className="text-slate-500 dark:text-slate-400">Vente introuvable</p>
          <Link href="/admin/trading/ventes" className="text-[#3E4E6F] hover:text-[#2E3A5F] mt-4 inline-block">
            Retour à la liste
          </Link>
        </div>
      </div>
    )
  }

  // Créer le workflow s'il n'existe pas (directement avec Prisma pour éviter revalidatePath pendant le rendu)
  let workflow = sale.workflow
  if (!workflow) {
    try {
      const user = await getSessionUser()
      
      // Vérifier si un workflow existe déjà (race condition)
      const existing = await prisma.saleWorkflow.findUnique({
        where: { saleId: sale.id },
        include: {
          issues: {
            where: {
              status: { in: ["OPEN", "IN_PROGRESS"] },
            },
            orderBy: { createdAt: "desc" },
          },
          documents: {
            orderBy: { createdAt: "desc" },
          },
        },
      })

      if (!existing) {
        await prisma.saleWorkflow.create({
          data: {
            saleId: sale.id,
            currentStep: "ORDER_PLACED", // String au lieu de enum
            completedSteps: ["ORDER_PLACED"],
            timeline: [
              {
                step: "ORDER_PLACED",
                date: new Date().toISOString(),
                user: user.id,
                notes: "Workflow créé",
              },
            ],
          },
        })
        
        // Recharger le workflow avec toutes les relations
        workflow = await prisma.saleWorkflow.findUnique({
          where: { saleId: sale.id },
          include: {
            issues: {
              where: {
                status: { in: ["OPEN", "IN_PROGRESS"] },
              },
              orderBy: { createdAt: "desc" },
            },
            documents: {
              orderBy: { createdAt: "desc" },
            },
          },
        })
      } else {
        workflow = existing
      }
    } catch (error: any) {
      return (
        <div className="space-y-6">
          <div className="text-center py-12">
            <p className="text-red-500">Erreur lors de la création du workflow</p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              {error.message || "Vérifiez que la migration Prisma a été exécutée."}
            </p>
            <Link
              href={`/admin/trading/ventes/${id}`}
              className="text-[#3E4E6F] hover:text-[#2E3A5F] mt-4 inline-block"
            >
              Retour aux détails
            </Link>
          </div>
        </div>
      )
    }
  }

  if (!workflow) {
    return (
      <div className="space-y-6">
        <div className="text-center py-12">
          <p className="text-slate-500 dark:text-slate-400">Workflow introuvable</p>
          <Link href={`/admin/trading/ventes/${id}`} className="text-[#3E4E6F] hover:text-[#2E3A5F] mt-4 inline-block">
            Retour aux détails
          </Link>
        </div>
      </div>
    )
  }

  if (!workflow) {
    return (
      <div className="space-y-6">
        <div className="text-center py-12">
          <p className="text-slate-500 dark:text-slate-400">Workflow introuvable</p>
        </div>
      </div>
    )
  }

  const completedSteps = Array.isArray(workflow.completedSteps)
    ? (workflow.completedSteps as string[])
    : []

  // Extraire l'image depuis le timeline
  const timeline = (workflow.timeline as any) || []
  const imageEntry = Array.isArray(timeline)
    ? timeline.find((entry: any) => entry.type === 'IMAGE_UPLOAD' && entry.image)
    : null
  const currentImageUrl = imageEntry?.image || null

  // Charger le workflow (async) ou utiliser la version sync en fallback
  const workflowDef = await getWorkflowForSaleType(sale.saleType, sale.businessUnit)
  const progress = workflowDef?.steps?.length
    ? Math.round((completedSteps.length / workflowDef.steps.length) * 100)
    : 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Workflow - {sale.saleNumber}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Suivi complet de la vente depuis la commande jusqu&apos;à la livraison
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/admin/trading/ventes/${id}/workflow/settings`}
            className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Paramètres
          </Link>
          <Link
            href={`/admin/trading/ventes/${id}`}
            className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Retour aux détails
          </Link>
        </div>
      </div>

      {/* Notifications */}
      <WorkflowNotifications workflow={workflow} sale={sale} />

      {/* Upload d'image */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
          Image du workflow
        </h2>
        <WorkflowImageUpload workflowId={workflow.id} currentImageUrl={currentImageUrl} />
      </div>

      {/* Indicateur de progression */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Progression</span>
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{progress}%</span>
        </div>
        <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
          <div
            className="bg-gradient-to-r from-[#3E4E6F] to-[#5A6A8F] h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          Étape actuelle : <span className="font-semibold">{workflow.currentStep}</span>
        </div>
      </div>

      {/* Workflow Builder */}
      <WorkflowBuilder workflow={workflow} saleType={sale.saleType} saleId={sale.id} />

      {/* Problèmes */}
      <IssueTracker workflowId={workflow.id} issues={workflow.issues || []} saleId={sale.id} />

      {/* Synchronisation Amen Global */}
      {workflow.currentStep === "LOGISTICS_STARTED" && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Synchronisation avec Amen Global
          </h2>
          <AmenSyncButton workflowId={workflow.id} currentStep={workflow.currentStep} />
        </div>
      )}

      {/* Notification Amen */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
          Notification Amen Global
        </h2>
        <NotifyAmenButton saleId={id} />
      </div>
    </div>
  )
}

