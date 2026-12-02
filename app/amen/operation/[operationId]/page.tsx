import { cookies } from "next/headers"
import { redirect, notFound } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { getTranslations } from "next-intl/server"
import { validateClientAccessToken, getClientOperationByToken } from "@/app/actions/client-access-token"
import { isOperationCompleted } from "@/app/actions/client-operation-status"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { getDisplayCurrencyFromCookies } from "@/lib/currency"
import { safeGetUsdToCurrencyRate } from "@/lib/fx"
import { formatUsdAsClientCurrency } from "@/lib/money"
import { ClientTimeline } from "./_components/ClientTimeline"
import { VehicleMedia } from "./_components/VehicleMedia"
import { OperationHeader } from "@/components/amen/operation-header"

// Fonction pour créer les étapes de la timeline avec traductions
function getClientTimelineSteps(t: any) {
  return [
    {
      key: "DEMANDE_CREEE",
      label: t("timeline.demandCreated.label"),
      description: t("timeline.demandCreated.description"),
    },
    {
      key: "CONFIRMATION_MODELE_FRAIS",
      label: t("timeline.modelConfirmed.label"),
      description: t("timeline.modelConfirmed.description"),
    },
    {
      key: "SIGNATURE_CONTRATS",
      label: t("timeline.contractsSigned.label"),
      description: t("timeline.contractsSigned.description"),
    },
    {
      key: "COMMANDE_PASSEE",
      label: t("timeline.orderPlaced.label"),
      description: t("timeline.orderPlaced.description"),
    },
    {
      key: "PAIEMENT_RECU",
      label: t("timeline.paymentReceived.label"),
      description: t("timeline.paymentReceived.description"),
    },
    {
      key: "VEHICULE_EN_TRANSIT",
      label: t("timeline.vehicleInTransit.label"),
      description: t("timeline.vehicleInTransit.description"),
    },
    {
      key: "ARRIVEE_PORT",
      label: t("timeline.portArrival.label"),
      description: t("timeline.portArrival.description"),
    },
    {
      key: "DOUANE",
      label: t("timeline.customs.label"),
      description: t("timeline.customs.description"),
    },
    {
      key: "HOMOLOGATION",
      label: t("timeline.homologation.label"),
      description: t("timeline.homologation.description"),
    },
    {
      key: "LIVRAISON",
      label: t("timeline.delivery.label"),
      description: t("timeline.delivery.description"),
    },
  ] as const
}

// Mapping des étapes du workflow vers les étapes client
function mapWorkflowStepToClientStep(workflowStep: string, saleStatus: string, dossierStatus: string, dossierStep?: string): string {
  // Mapping basé sur les étapes du workflow
  const stepMap: Record<string, string> = {
    ORDER_PLACED: "COMMANDE_PASSEE",
    PAYMENT_RECEIVED: "PAIEMENT_RECU",
    CLIENT_PAYMENT_RECEIVED: "PAIEMENT_RECU",
    PORT_ARRIVAL: "ARRIVEE_PORT",
    CUSTOMS_CLEARANCE: "DOUANE",
    HOMOLOGATION: "HOMOLOGATION",
    LOGISTICS_STARTED: "VEHICULE_EN_TRANSIT",
    COMPLETED: "LIVRAISON",
  }

  // Mapping basé sur les étapes du dossier (DossierStep)
  const dossierStepMap: Record<string, string> = {
    CONSEIL: "DEMANDE_CREEE",
    SOURCING: "CONFIRMATION_MODELE_FRAIS",
    TRANSFERT: "SIGNATURE_CONTRATS",
    TRANSIT: "VEHICULE_EN_TRANSIT",
    HOMOLOGATION: "HOMOLOGATION",
    LIVRAISON: "LIVRAISON",
  }

  // Mapping basé sur le statut du dossier
  const dossierStatusMap: Record<string, string> = {
    NOUVEAU: "DEMANDE_CREEE",
    EN_COURS: "CONFIRMATION_MODELE_FRAIS",
    SOURCING: "SIGNATURE_CONTRATS",
    ACHAT: "COMMANDE_PASSEE",
    TRANSPORT: "VEHICULE_EN_TRANSIT",
    DOUANE: "DOUANE",
    VALIDE: "HOMOLOGATION",
    LIVRE: "LIVRAISON",
  }

  // Priorité : dossier step > workflow step > dossier status > sale status
  if (dossierStep && dossierStepMap[dossierStep]) {
    return dossierStepMap[dossierStep]
  }
  if (workflowStep && stepMap[workflowStep]) {
    return stepMap[workflowStep]
  }
  if (dossierStatus && dossierStatusMap[dossierStatus]) {
    return dossierStatusMap[dossierStatus]
  }
  if (saleStatus === "COMPLETED" || saleStatus === "DELIVERED") {
    return "LIVRAISON"
  }

  // Si c'est un dossier AMEN (dossierStatus existe), commencer par DEMANDE_CREEE
  // Sinon, c'est une vente Trading, commencer par COMMANDE_PASSEE
  if (dossierStatus) {
    return "DEMANDE_CREEE"
  }

  return "COMMANDE_PASSEE"
}

export default async function ClientOperationPage({
  params,
}: {
  params: Promise<{ operationId: string }>
}) {
  const { operationId } = await params
  const cookieStore = await cookies()
  const locale = cookieStore.get("NEXT_LOCALE")?.value || "fr"
  const requestedCurrency = getDisplayCurrencyFromCookies({ cookieStore, locale })
  const { rate: usdToTargetRate, effectiveTargetCurrency } = await safeGetUsdToCurrencyRate(requestedCurrency)
  
  // Charger les traductions
  const t = await getTranslations({ locale, namespace: "amen.operation" })

  // Vérifier l'authentification : soit token client, soit session NextAuth
  const token = cookieStore.get("client_access_token")?.value
  const session = await auth()

  let sale = null
  let workflow = null
  let dossier = null
  let client = null

  if (token) {
    // Accès via token client
    const validation = await validateClientAccessToken(token)
    if (!validation.valid || !validation.token) {
      redirect("/amen/access")
    }

    const operationData = await getClientOperationByToken(token)
    if (operationData.error || !operationData.operationId) {
      notFound()
    }

    sale = operationData.sale
    workflow = operationData.workflow
    dossier = operationData.dossier
    client = operationData.client
  } else if (session?.user) {
    // Accès via session NextAuth
    // Empêcher les admins d'accéder via leur session NextAuth
    if (session.user.role === "ADMIN" || session.user.role === "AGENT") {
      redirect("/admin")
    }
    
    // Récupérer l'opération directement depuis la base de données
    dossier = await prisma.dossier.findFirst({
      where: {
        id: operationId,
        userId: session.user.id,
        businessUnit: "AMEN",
      },
      include: {
        vehicle: true,
        documents: {
          orderBy: { createdAt: "desc" },
        },
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    })

    if (!dossier) {
      // Si ce n'est pas un dossier, chercher une vente
      sale = await prisma.sale.findFirst({
        where: {
          id: operationId,
          clientId: session.user.id,
        },
        include: {
          vehicle: true,
          product: true,
          client: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
          workflow: {
            include: {
              documents: {
                orderBy: { createdAt: "desc" },
              },
            },
          },
        },
      })

      if (sale) {
        workflow = sale.workflow
        client = sale.client
      }
    } else {
      client = dossier.user
    }

    if (!dossier && !sale) {
      notFound()
    }
  } else {
    // Pas d'authentification
    redirect("/amen/access")
  }

  // Vérifier que l'opération correspond
  if (operationId !== sale?.id && operationId !== dossier?.id) {
    notFound()
  }

  // Vérifier si l'opération est terminée
  const operationStatus = await isOperationCompleted(operationId)
  if (operationStatus.completed) {
    redirect("/amen/operation/completed")
  }

  // Déterminer l'étape actuelle pour la timeline
  const currentWorkflowStep = workflow?.currentStep || ""
  const currentDossierStep = dossier?.currentStep || ""
  const saleStatus = sale?.status || ""
  const dossierStatus = dossier?.status || ""
  const currentClientStep = mapWorkflowStepToClientStep(currentWorkflowStep, saleStatus, dossierStatus, currentDossierStep)

  // Récupérer le véhicule (depuis sale ou dossier)
  const vehicle = sale?.vehicle || dossier?.vehicle

  // Récupérer les documents (workflow documents et dossier documents)
  const workflowDocuments = (workflow?.documents as any[]) || []
  const dossierDocuments = (dossier?.documents as any[]) || []
  const documents = [...workflowDocuments, ...dossierDocuments]

  // Récupérer les médias (images, vidéos, rapports) depuis les métadonnées
  // Les médias peuvent être stockés dans sale.notes (JSON) ou dans un champ dédié
  let vehicleImages: string[] = []
  let vehicleVideos: string[] = []
  let inspectionReport: string | null = null

  try {
    if (sale?.notes) {
      const parsed = JSON.parse(sale.notes)
      if (parsed.vehicleImages) vehicleImages = parsed.vehicleImages
      if (parsed.vehicleVideos) vehicleVideos = parsed.vehicleVideos
      if (parsed.inspectionReport) inspectionReport = parsed.inspectionReport
    }
  } catch (e) {
    // Si notes n'est pas du JSON, on ignore
  }

  // Aussi vérifier dans dossier.notes si disponible
  try {
    if (dossier?.notes) {
      const parsed = JSON.parse(dossier.notes)
      if (parsed.vehicleImages) vehicleImages = [...vehicleImages, ...parsed.vehicleImages]
      if (parsed.vehicleVideos) vehicleVideos = [...vehicleVideos, ...parsed.vehicleVideos]
      if (parsed.inspectionReport && !inspectionReport) inspectionReport = parsed.inspectionReport
    }
  } catch (e) {
    // Si notes n'est pas du JSON, on ignore
  }

  // Extraire les informations financières
  let cifPrice: number | null = null
  let estimatedFees = {
    dedouanement: null as number | null,
    homologation: null as number | null,
    logistique: null as number | null,
  }

  // Récupérer le prix CIF depuis le workflow ou les données du dossier
  if (workflow?.incoterm === "CIF" && sale?.amount) {
    cifPrice = sale.amount
  } else if (dossier?.sourcingData && typeof dossier.sourcingData === "object") {
    const sourcing = dossier.sourcingData as any
    if (sourcing.cifPrice) cifPrice = sourcing.cifPrice
    else if (sourcing.price) cifPrice = sourcing.price
  }

  // Récupérer les frais estimatifs depuis les données du dossier
  if (dossier) {
    try {
      // Frais de dédouanement
      if (dossier.homologationData && typeof dossier.homologationData === "object") {
        const homologation = dossier.homologationData as any
        if (homologation.customsFees) estimatedFees.dedouanement = homologation.customsFees
      }
      if (dossier.transitData && typeof dossier.transitData === "object") {
        const transit = dossier.transitData as any
        if (transit.customsFees) estimatedFees.dedouanement = transit.customsFees
      }

      // Frais d'homologation
      if (dossier.homologationData && typeof dossier.homologationData === "object") {
        const homologation = dossier.homologationData as any
        if (homologation.fees) estimatedFees.homologation = homologation.fees
        else if (homologation.homologationFees) estimatedFees.homologation = homologation.homologationFees
      }

      // Frais de logistique
      if (dossier.transitData && typeof dossier.transitData === "object") {
        const transit = dossier.transitData as any
        if (transit.logisticsFees) estimatedFees.logistique = transit.logisticsFees
        else if (transit.transportFees) estimatedFees.logistique = transit.transportFees
      }
      if (dossier.deliveryData && typeof dossier.deliveryData === "object") {
        const delivery = dossier.deliveryData as any
        if (delivery.logisticsFees) estimatedFees.logistique = delivery.logisticsFees
      }
    } catch (e) {
      // Ignorer les erreurs de parsing
    }
  }

  // Créer les étapes de la timeline avec traductions
  const CLIENT_TIMELINE_STEPS = getClientTimelineSteps(t)
  
  // Filtrer les étapes selon le type d'opération
  // Pour les dossiers AMEN, afficher toutes les étapes (y compris les étapes initiales)
  // Pour les ventes Trading, exclure les étapes initiales spécifiques aux dossiers AMEN
  const amenSpecificSteps = ["DEMANDE_CREEE", "CONFIRMATION_MODELE_FRAIS", "SIGNATURE_CONTRATS"]
  const displaySteps = dossier
    ? CLIENT_TIMELINE_STEPS // Dossier AMEN : toutes les étapes
    : CLIENT_TIMELINE_STEPS.filter((step) => !amenSpecificSteps.includes(step.key)) // Vente Trading : exclure les étapes AMEN

  // Ajuster l'étape actuelle si c'est une vente Trading et qu'on est sur une étape AMEN
  let adjustedCurrentStep = currentClientStep
  if (!dossier && amenSpecificSteps.includes(currentClientStep)) {
    adjustedCurrentStep = "COMMANDE_PASSEE"
  }

  // Calculer le pourcentage de progression
  const currentStepIndex = displaySteps.findIndex((step) => step.key === adjustedCurrentStep)
  const progress = currentStepIndex >= 0 ? ((currentStepIndex + 1) / displaySteps.length) * 100 : 0

  return (
    <>
      <OperationHeader />
      <div className="min-h-screen bg-gradient-to-br from-amen-bg via-amen-bg-card to-amen-bg pt-20 pb-12 px-4">
        <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-amen-primary">
            {t("operation.title")}
          </h1>
          <p className="mt-2 text-gray-600">
            {sale?.saleNumber && `Vente #${sale.saleNumber}`}
            {dossier && !sale && `Dossier #${dossier.id.slice(0, 8)}`}
          </p>
        </div>

        {/* Timeline */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>{t("progress.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ClientTimeline
              steps={displaySteps}
              currentStep={adjustedCurrentStep}
              progress={progress}
              completedText={t("progress.completed")}
            />
          </CardContent>
        </Card>

        {/* Informations financières */}
        {(cifPrice || estimatedFees.dedouanement || estimatedFees.homologation || estimatedFees.logistique) && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>{t("financial.title")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {cifPrice && (
                  <div className="rounded-lg bg-amen-primary/5 p-4">
                    <p className="text-sm font-medium text-gray-600">{t("financial.cifPrice")}</p>
                    <p className="text-2xl font-bold text-amen-primary">
                      {formatUsdAsClientCurrency({
                        amountUsd: cifPrice,
                        targetCurrency: effectiveTargetCurrency,
                        locale,
                        usdToTargetRate,
                      })}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {t("financial.cifDescription")}
                    </p>
                  </div>
                )}

                {(estimatedFees.dedouanement || estimatedFees.homologation || estimatedFees.logistique) && (
                  <div>
                    <p className="mb-3 text-sm font-medium text-gray-600">
                      {t("financial.estimatedFees")}
                    </p>
                    <div className="space-y-2">
                      {estimatedFees.dedouanement && (
                        <div className="flex items-center justify-between rounded-lg border p-3">
                          <span className="text-gray-700">{t("financial.customsFees")}</span>
                          <span className="font-semibold">
                            {formatUsdAsClientCurrency({
                              amountUsd: estimatedFees.dedouanement,
                              targetCurrency: effectiveTargetCurrency,
                              locale,
                              usdToTargetRate,
                            })}
                          </span>
                        </div>
                      )}
                      {estimatedFees.homologation && (
                        <div className="flex items-center justify-between rounded-lg border p-3">
                          <span className="text-gray-700">{t("financial.homologationFees")}</span>
                          <span className="font-semibold">
                            {formatUsdAsClientCurrency({
                              amountUsd: estimatedFees.homologation,
                              targetCurrency: effectiveTargetCurrency,
                              locale,
                              usdToTargetRate,
                            })}
                          </span>
                        </div>
                      )}
                      {estimatedFees.logistique && (
                        <div className="flex items-center justify-between rounded-lg border p-3">
                          <span className="text-gray-700">{t("financial.logisticsFees")}</span>
                          <span className="font-semibold">
                            {formatUsdAsClientCurrency({
                              amountUsd: estimatedFees.logistique,
                              targetCurrency: effectiveTargetCurrency,
                              locale,
                              usdToTargetRate,
                            })}
                          </span>
                        </div>
                      )}
                    </div>
                    <p className="mt-3 text-xs text-gray-500">
                      {t("financial.feesNote")}
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Informations véhicule */}
        {vehicle && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Véhicule</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <p className="text-2xl font-semibold text-amen-primary">
                    {vehicle.brand} {vehicle.model}
                  </p>
                  <p className="text-gray-600">{t("vehicle.year")}: {vehicle.year}</p>
                  {vehicle.price && !cifPrice && (
                    <p className="mt-2 text-lg font-medium">
                      {t("vehicle.price")}:{" "}
                      {formatUsdAsClientCurrency({
                        amountUsd: vehicle.price,
                        targetCurrency: effectiveTargetCurrency,
                        locale,
                        usdToTargetRate,
                      })}
                    </p>
                  )}
                </div>

                {/* Médias du véhicule */}
                {(vehicleImages.length > 0 || vehicleVideos.length > 0 || inspectionReport) && (
                  <div className="mt-6">
                    <VehicleMedia
                      images={vehicleImages}
                      videos={vehicleVideos}
                      inspectionReport={inspectionReport}
                    />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Documents */}
        {documents.length > 0 && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>{t("documents.title")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {documents.map((doc: any) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between rounded-lg border p-4 hover:bg-gray-50"
                  >
                    <div>
                      <p className="font-medium">{doc.name}</p>
                      <p className="text-sm text-gray-500">
                        {doc.type?.replace("_", " ") || "Document"} •{" "}
                        {new Date(doc.createdAt).toLocaleDateString("fr-FR")}
                      </p>
                    </div>
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-amen-primary hover:underline"
                    >
                      Télécharger
                    </a>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Notes visibles au client */}
        {(sale?.notes || dossier?.notes) && (
          <Card>
            <CardHeader>
              <CardTitle>{t("information.title")}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-gray-700">
                {sale?.notes || dossier?.notes}
              </p>
            </CardContent>
          </Card>
        )}
        </div>
      </div>
    </>
  )
}
