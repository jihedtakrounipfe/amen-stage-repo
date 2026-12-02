import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { updateAmenDossierStep } from "@/app/actions/dossier"
import { redirect } from "next/navigation"
import Link from "next/link"
import { BusinessUnit, DossierStep } from "@prisma/client"
import { getWorkflowForAmenDossier } from "@/lib/workflow-engine"
import { CheckCircle2 } from "lucide-react"

const stepLabels: Record<DossierStep, string> = {
  [DossierStep.CONSEIL]: "Conseil",
  [DossierStep.SOURCING]: "Sourcing",
  [DossierStep.TRANSFERT]: "Transfert",
  [DossierStep.TRANSIT]: "Transit",
  [DossierStep.HOMOLOGATION]: "Homologation",
  [DossierStep.LIVRAISON]: "Livraison",
}

function stepToDossierStep(step: string): DossierStep | null {
  const normalized = step.replace(/-/g, "_").toUpperCase()
  const validSteps = Object.values(DossierStep) as string[]
  if (validSteps.includes(normalized)) {
    return normalized as DossierStep
  }
  return null
}

export default async function DossierWorkflowStepPage({
  params,
}: {
  params: Promise<{ id: string; step: string }>
}) {
  await requirePermission("amen:dossiers:update")
  const { id, step } = await params

  const stepEnum = stepToDossierStep(step)
  if (!stepEnum) {
    return (
      <div className="space-y-6">
        <div className="text-center py-12">
          <p className="text-red-500">Étape invalide</p>
          <Link
            href={`/admin/amen/dossiers/${id}/workflow`}
            className="text-amen-primary hover:text-amen-primary-dark mt-4 inline-block"
          >
            Retour au workflow
          </Link>
        </div>
      </div>
    )
  }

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
          <Link
            href={`/admin/amen/dossiers/${id}/workflow`}
            className="text-amen-primary hover:text-amen-primary-dark mt-4 inline-block"
          >
            Retour au workflow
          </Link>
        </div>
      </div>
    )
  }

  // Charger le workflow depuis les templates AMEN
  const workflowDef = await getWorkflowForAmenDossier(dossier.regimeType || undefined)
  const stepDef = workflowDef.steps.find((s) => (s.stepKey || s.step).toUpperCase() === stepEnum.toString())

  // Calculer les étapes complétées depuis la timeline
  const timeline = (dossier.timeline as any) || []
  const completedSteps = Array.isArray(timeline)
    ? timeline
        .filter((event: any) => event.type === "step_completed" || event.status === "completed")
        .map((event: any) => (event.step || event.currentStep)?.toUpperCase())
        .filter(Boolean)
    : []

  const isCurrentStep = dossier.currentStep === stepEnum
  const isCompleted = completedSteps.includes(stepEnum.toString())

  // Vérifier si l'étape est accessible
  let isAccessible = isCurrentStep || isCompleted

  if (!isAccessible && stepDef?.dependsOn) {
    isAccessible = stepDef.dependsOn.every((dep) => completedSteps.includes(dep.toUpperCase()))
  }

  if (!isAccessible) {
    return (
      <div className="space-y-6">
        <div className="text-center py-12">
          <p className="text-slate-500 dark:text-slate-400">Cette étape n&apos;est pas accessible</p>
          <p className="text-sm text-slate-400 dark:text-slate-500 mt-2">
            {stepDef?.dependsOn && stepDef.dependsOn.length > 0 ? (
              <>Dépendances requises : {stepDef.dependsOn.join(", ")}</>
            ) : (
              `Étape actuelle : ${dossier.currentStep || "Non définie"}`
            )}
          </p>
          <Link
            href={`/admin/amen/dossiers/${id}/workflow`}
            className="text-amen-primary hover:text-amen-primary-dark mt-4 inline-block"
          >
            Retour au workflow
          </Link>
        </div>
      </div>
    )
  }

  // Récupérer les données spécifiques de l'étape depuis les données JSON du dossier
  const stepData: any = {}
  if (stepEnum === DossierStep.CONSEIL && dossier.fcrData) {
    stepData.fcrData = dossier.fcrData
  } else if (stepEnum === DossierStep.SOURCING && dossier.sourcingData) {
    stepData.sourcingData = dossier.sourcingData
  } else if (stepEnum === DossierStep.TRANSFERT && dossier.transferData) {
    stepData.transferData = dossier.transferData
  } else if (stepEnum === DossierStep.TRANSIT && dossier.transitData) {
    stepData.transitData = dossier.transitData
  } else if (stepEnum === DossierStep.HOMOLOGATION && dossier.homologationData) {
    stepData.homologationData = dossier.homologationData
  } else if (stepEnum === DossierStep.LIVRAISON && dossier.deliveryData) {
    stepData.deliveryData = dossier.deliveryData
  }

  async function completeStep(formData: FormData) {
    "use server"
    const notes = String(formData.get("notes") || "")

    // Récupérer les données spécifiques selon l'étape
    const stepDataToSave: any = {}

    // Pour chaque étape, récupérer les données spécifiques depuis le formulaire
    if (stepEnum === DossierStep.CONSEIL) {
      const eligible = formData.get("fcrEligible")
      const savings = formData.get("fcrSavings")
      if (eligible) stepDataToSave.eligible = eligible === "true"
      if (savings) stepDataToSave.savings = parseFloat(String(savings))
    } else if (stepEnum === DossierStep.SOURCING) {
      const supplier = formData.get("supplier")
      const price = formData.get("price")
      if (supplier) stepDataToSave.supplier = String(supplier)
      if (price) stepDataToSave.price = parseFloat(String(price))
    } else if (stepEnum === DossierStep.TRANSFERT) {
      const amount = formData.get("amount")
      const date = formData.get("transferDate")
      if (amount) stepDataToSave.amount = parseFloat(String(amount))
      if (date) stepDataToSave.date = String(date)
    } else if (stepEnum === DossierStep.TRANSIT) {
      const partner = formData.get("partner")
      const departureDate = formData.get("departureDate")
      const arrivalDate = formData.get("arrivalDate")
      if (partner) stepDataToSave.partner = String(partner)
      if (departureDate) stepDataToSave.departureDate = String(departureDate)
      if (arrivalDate) stepDataToSave.arrivalDate = String(arrivalDate)
    } else if (stepEnum === DossierStep.HOMOLOGATION) {
      const atiNumber = formData.get("atiNumber")
      const date = formData.get("homologationDate")
      if (atiNumber) stepDataToSave.atiNumber = String(atiNumber)
      if (date) stepDataToSave.date = String(date)
    } else if (stepEnum === DossierStep.LIVRAISON) {
      const date = formData.get("deliveryDate")
      const recipient = formData.get("recipient")
      if (date) stepDataToSave.date = String(date)
      if (recipient) stepDataToSave.recipient = String(recipient)
    }

    const result = await updateAmenDossierStep(id, {
      step: stepEnum,
      notes,
      stepData: Object.keys(stepDataToSave).length > 0 ? stepDataToSave : undefined,
    })

    if (result.success) {
      redirect(`/admin/amen/dossiers/${id}/workflow`)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-amen-primary to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
            {stepLabels[stepEnum]} - Dossier #{dossier.id.slice(0, 8)}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            {isCompleted
              ? "Visualiser cette étape complétée"
              : isCurrentStep
                ? "Compléter cette étape du workflow"
                : "Accéder à cette étape"}
          </p>
        </div>
        <Link
          href={`/admin/amen/dossiers/${id}/workflow`}
          className="px-4 py-2 border border-amen-gray-dark dark:border-slate-600 rounded-lg text-sm font-medium text-amen-text-dark dark:text-slate-300 hover:bg-amen-bg-soft dark:hover:bg-slate-700"
        >
          Retour au workflow
        </Link>
      </div>

      {/* Afficher les informations de l'étape complétée */}
      {isCompleted && (
        <div className="border border-green-200 dark:border-green-800 bg-green-50/30 dark:bg-green-900/10 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 mb-4">
            <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
            <h2 className="text-lg font-semibold text-green-900 dark:text-green-100">
              Cette étape est complétée
            </h2>
          </div>

          {/* Afficher les données de l'étape depuis la timeline */}
          {(() => {
            const stepEntry = Array.isArray(timeline)
              ? timeline.find((entry: any) => entry.step?.toUpperCase() === stepEnum.toString())
              : null

            const entryData = stepEntry?.data || stepData

            if (stepEntry || Object.keys(stepData).length > 0) {
              return (
                <div className="space-y-3">
                  {stepEntry?.date && (
                    <div>
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        Date de complétion :{" "}
                      </span>
                      <span className="text-sm text-slate-600 dark:text-slate-400">
                        {new Date(stepEntry.date).toLocaleDateString("fr-FR", {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  )}
                  {stepEntry?.notes && (
                    <div>
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Notes : </span>
                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{stepEntry.notes}</p>
                    </div>
                  )}
                  {entryData && Object.keys(entryData).length > 0 && (
                    <div className="mt-2 p-4 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        Détails de l&apos;étape :{" "}
                      </span>
                      <pre className="text-xs text-slate-600 dark:text-slate-400 whitespace-pre-wrap mt-2">
                        {JSON.stringify(entryData, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              )
            }
            return null
          })()}
        </div>
      )}

      {!isCompleted && (
        <form
          action={completeStep}
          className="border border-amen-gray-dark dark:border-slate-700 bg-amen-bg-card dark:bg-slate-800 rounded-xl p-6 space-y-6"
        >
          {/* Champs spécifiques selon l'étape */}
          {stepEnum === DossierStep.CONSEIL && (
            <>
              <div>
                <label className="block text-sm font-semibold text-amen-text-dark dark:text-slate-100 mb-2">
                  Éligible FCR
                </label>
                <select
                  name="fcrEligible"
                  className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
                >
                  <option value="">Sélectionner...</option>
                  <option value="true">Oui</option>
                  <option value="false">Non</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-amen-text-dark dark:text-slate-100 mb-2">
                  Économies potentielles (TND)
                </label>
                <input
                  type="number"
                  name="fcrSavings"
                  step="0.01"
                  className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
                  placeholder="0.00"
                />
              </div>
            </>
          )}

          {stepEnum === DossierStep.SOURCING && (
            <>
              <div>
                <label className="block text-sm font-semibold text-amen-text-dark dark:text-slate-100 mb-2">Fournisseur</label>
                <input
                  type="text"
                  name="supplier"
                  className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
                  placeholder="Nom du fournisseur"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-amen-text-dark dark:text-slate-100 mb-2">Prix (USD)</label>
                <input
                  type="number"
                  name="price"
                  step="0.01"
                  className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
                  placeholder="0.00"
                />
              </div>
            </>
          )}

          {stepEnum === DossierStep.TRANSFERT && (
            <>
              <div>
                <label className="block text-sm font-semibold text-amen-text-dark dark:text-slate-100 mb-2">Montant (USD)</label>
                <input
                  type="number"
                  name="amount"
                  step="0.01"
                  className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-amen-text-dark dark:text-slate-100 mb-2">Date de transfert</label>
                <input
                  type="date"
                  name="transferDate"
                  className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
                  defaultValue={new Date().toISOString().split("T")[0]}
                />
              </div>
            </>
          )}

          {stepEnum === DossierStep.TRANSIT && (
            <>
              <div>
                <label className="block text-sm font-semibold text-amen-text-dark dark:text-slate-100 mb-2">Partenaire logistique</label>
                <input
                  type="text"
                  name="partner"
                  className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
                  placeholder="Nom du partenaire"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-amen-text-dark dark:text-slate-100 mb-2">Date de départ</label>
                <input
                  type="date"
                  name="departureDate"
                  className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-amen-text-dark dark:text-slate-100 mb-2">Date d&apos;arrivée</label>
                <input
                  type="date"
                  name="arrivalDate"
                  className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
                />
              </div>
            </>
          )}

          {stepEnum === DossierStep.HOMOLOGATION && (
            <>
              <div>
                <label className="block text-sm font-semibold text-amen-text-dark dark:text-slate-100 mb-2">Numéro ATI</label>
                <input
                  type="text"
                  name="atiNumber"
                  className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
                  placeholder="Numéro ATI"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-amen-text-dark dark:text-slate-100 mb-2">Date d&apos;homologation</label>
                <input
                  type="date"
                  name="homologationDate"
                  className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
                  defaultValue={new Date().toISOString().split("T")[0]}
                />
              </div>
            </>
          )}

          {stepEnum === DossierStep.LIVRAISON && (
            <>
              <div>
                <label className="block text-sm font-semibold text-amen-text-dark dark:text-slate-100 mb-2">Date de livraison</label>
                <input
                  type="date"
                  name="deliveryDate"
                  className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
                  defaultValue={new Date().toISOString().split("T")[0]}
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-amen-text-dark dark:text-slate-100 mb-2">Destinataire</label>
                <input
                  type="text"
                  name="recipient"
                  className="h-11 w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
                  placeholder="Nom du destinataire"
                  defaultValue={dossier.user?.name || dossier.user?.email || ""}
                />
              </div>
            </>
          )}

          {/* Notes générales */}
          <div>
            <label className="block text-sm font-semibold text-amen-text-dark dark:text-slate-100 mb-2">Notes (optionnel)</label>
            <textarea
              name="notes"
              rows={4}
              className="w-full rounded-lg border border-amen-gray-dark dark:border-slate-600 bg-amen-bg-card dark:bg-slate-700 px-4 py-2 text-sm text-amen-text-dark dark:text-slate-100 focus:border-amen-primary focus:ring-2 focus:ring-amen-primary/20 transition-all outline-none"
              placeholder="Ajoutez des notes sur cette étape..."
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="submit"
              className="px-6 py-2 bg-amen-primary hover:bg-amen-primary-dark text-white rounded-lg font-medium transition-colors"
            >
              Compléter cette étape
            </button>
            <Link
              href={`/admin/amen/dossiers/${id}/workflow`}
              className="px-6 py-2 border border-amen-gray-dark dark:border-slate-600 rounded-lg text-sm font-medium text-amen-text-dark dark:text-slate-300 hover:bg-amen-bg-soft dark:hover:bg-slate-700"
            >
              Annuler
            </Link>
          </div>
        </form>
      )}

      {/* Section Documents */}
      {dossier.documents.length > 0 && (
        <div className="border border-amen-gray-dark dark:border-slate-700 bg-amen-bg-card dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-amen-text-dark dark:text-slate-100 mb-4">Documents de cette étape</h2>
          <div className="space-y-2">
            {dossier.documents
              .filter((doc) => {
                // Filtrer les documents liés à cette étape si possible
                return true
              })
              .map((doc) => (
                <Link
                  key={doc.id}
                  href={`/admin/amen/documents/${doc.id}`}
                  className="flex items-center justify-between rounded-lg border border-amen-gray-dark dark:border-slate-700 p-3 transition-colors hover:bg-amen-bg-soft dark:hover:bg-slate-700/50"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-amen-primary/10 dark:bg-amen-primary/20 rounded-lg">
                      <svg
                        className="h-5 w-5 text-amen-primary"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
                    </div>
                    <div>
                      <div className="font-medium text-amen-text-dark dark:text-slate-100">{doc.name}</div>
                      <div className="text-xs text-amen-text-light dark:text-slate-400">
                        {doc.type} · {new Date(doc.createdAt).toLocaleDateString("fr-FR")}
                      </div>
                    </div>
                  </div>
                  <span className="text-sm text-amen-primary hover:text-amen-primary-dark">Voir</span>
                </Link>
              ))}
          </div>
        </div>
      )}
    </div>
  )
}
