import { SaleType, PaymentMethod, Incoterm, BusinessUnit, RegimeType } from "@prisma/client"
import { WorkflowStep } from "@/lib/prisma-enums"
import { prisma } from "@/lib/prisma"

export interface WorkflowStepDefinition {
  step: string // String pour workflows dynamiques
  stepKey?: string // Pour workflows dynamiques
  label: string
  description: string
  required: boolean
  optional: boolean
  dependsOn?: string[]
  requiredDocuments?: string[]
}

export interface WorkflowDefinition {
  steps: WorkflowStepDefinition[]
  name: string
  description: string
}

/**
 * Retourne les étapes du workflow selon le type de vente
 * Charge depuis la DB si un template existe, sinon utilise les workflows par défaut
 */
export async function getWorkflowForSaleType(
  saleType: SaleType,
  businessUnit?: BusinessUnit
): Promise<WorkflowDefinition> {
  // Essayer de charger depuis la DB
  const template = await getWorkflowTemplateFromDB(saleType, businessUnit)
  if (template) {
    return convertTemplateToDefinition(template)
  }

  // Fallback sur les workflows par défaut
  if (saleType === "TRIANGULAIRE") {
    return getTriangularWorkflow()
  }
  return getDirectWorkflow()
}

/**
 * Retourne le workflow pour un dossier AMEN basé sur le regimeType
 * Utilise les templates AMEN depuis la DB
 */
export async function getWorkflowForAmenDossier(regimeType?: RegimeType | string | null): Promise<WorkflowDefinition> {
  try {
    // Essayer de trouver un template spécifique au régime
    let template = null
    const regimeStr = typeof regimeType === "string" ? regimeType : regimeType
    
    if (regimeStr === RegimeType.FAMILLE || regimeStr === "FAMILLE") {
      template = await prisma.workflowTemplate.findFirst({
        where: {
          businessUnit: BusinessUnit.AMEN,
          saleType: SaleType.DIRECTE,
          name: { contains: "FAMILLE" },
          isActive: true,
        },
        include: {
          steps: {
            orderBy: { order: "asc" },
          },
        },
      })
    } else if (regimeStr === RegimeType.FCR || regimeStr === "FCR") {
      template = await prisma.workflowTemplate.findFirst({
        where: {
          businessUnit: BusinessUnit.AMEN,
          saleType: SaleType.DIRECTE,
          name: { contains: "FCR" },
          isActive: true,
        },
        include: {
          steps: {
            orderBy: { order: "asc" },
          },
        },
      })
    } else if (regimeStr === RegimeType.ELECTRIC_HYBRID || regimeStr === "ELECTRIC_HYBRID") {
      template = await prisma.workflowTemplate.findFirst({
        where: {
          businessUnit: BusinessUnit.AMEN,
          saleType: SaleType.DIRECTE,
          name: { contains: "Électrique" },
          isActive: true,
        },
        include: {
          steps: {
            orderBy: { order: "asc" },
          },
        },
      })
    }
    
    // Si pas de template spécifique, utiliser le template par défaut AMEN
    if (!template) {
      template = await prisma.workflowTemplate.findFirst({
        where: {
          businessUnit: BusinessUnit.AMEN,
          saleType: SaleType.DIRECTE,
          isDefault: true,
          isActive: true,
        },
        include: {
          steps: {
            orderBy: { order: "asc" },
          },
        },
      })
    }
    
    if (template) {
      return convertTemplateToDefinition(template)
    }
    
    // Fallback: retourner un workflow par défaut basé sur les DossierStep
    return {
      name: "Workflow Standard AMEN",
      description: "Workflow standard pour les dossiers AMEN",
      steps: [
        {
          step: "CONSEIL",
          stepKey: "CONSEIL",
          label: "Conseil",
          description: "Phase de conseil et d'analyse des besoins du client",
          required: true,
          optional: false,
        },
        {
          step: "SOURCING",
          stepKey: "SOURCING",
          label: "Sourcing",
          description: "Recherche et sélection du véhicule",
          required: true,
          optional: false,
          dependsOn: ["CONSEIL"],
        },
        {
          step: "TRANSFERT",
          stepKey: "TRANSFERT",
          label: "Transfert",
          description: "Transfert bancaire et paiement",
          required: true,
          optional: false,
          dependsOn: ["SOURCING"],
        },
        {
          step: "TRANSIT",
          stepKey: "TRANSIT",
          label: "Transit",
          description: "Transport du véhicule",
          required: true,
          optional: false,
          dependsOn: ["TRANSFERT"],
        },
        {
          step: "HOMOLOGATION",
          stepKey: "HOMOLOGATION",
          label: "Homologation",
          description: "Dédouanement et homologation",
          required: true,
          optional: false,
          dependsOn: ["TRANSIT"],
        },
        {
          step: "LIVRAISON",
          stepKey: "LIVRAISON",
          label: "Livraison",
          description: "Livraison au client",
          required: true,
          optional: false,
          dependsOn: ["HOMOLOGATION"],
        },
      ],
    }
  } catch (error) {
    console.error("Error loading workflow for AMEN dossier:", error)
    // Retourner un workflow par défaut en cas d'erreur
    return {
      name: "Workflow Standard AMEN",
      description: "Workflow standard pour les dossiers AMEN",
      steps: [],
    }
  }
}

/**
 * Version synchrone pour compatibilité (utilise les workflows par défaut)
 */
export function getWorkflowForSaleTypeSync(saleType: SaleType): WorkflowDefinition {
  if (saleType === "TRIANGULAIRE") {
    return getTriangularWorkflow()
  }
  return getDirectWorkflow()
}

/**
 * Export des workflows par défaut pour la migration
 */
export { getDirectWorkflow, getTriangularWorkflow }

/**
 * Charge un template de workflow depuis la DB
 */
export async function getWorkflowTemplateFromDB(
  saleType: SaleType,
  businessUnit?: BusinessUnit
): Promise<any | null> {
  try {
    const template = await prisma.workflowTemplate.findFirst({
      where: {
        saleType,
        ...(businessUnit && { businessUnit }),
        isActive: true,
        isDefault: true,
      },
      include: {
        steps: {
          orderBy: { order: "asc" },
        },
      },
    })

    return template
  } catch (error) {
    console.error("Error loading workflow template from DB:", error)
    return null
  }
}

/**
 * Convertit un template de workflow en WorkflowDefinition
 */
export function convertTemplateToDefinition(template: any): WorkflowDefinition {
  return {
    name: template.name,
    description: template.description || "",
    steps: template.steps.map((step: any) => ({
      step: step.stepKey, // Utiliser stepKey au lieu de step enum
      stepKey: step.stepKey,
      label: step.label,
      description: step.description,
      required: step.required,
      optional: step.optional,
      dependsOn: Array.isArray(step.dependsOn) ? step.dependsOn : [],
      requiredDocuments: Array.isArray(step.requiredDocuments) ? step.requiredDocuments : [],
    })),
  }
}

/**
 * Workflow pour vente directe
 */
function getDirectWorkflow(): WorkflowDefinition {
  return {
    name: "Vente Directe",
    description: "Workflow pour les ventes directes B2C",
    steps: [
      {
        step: "ORDER_PLACED",
        stepKey: "ORDER_PLACED",
        label: "Commande passée",
        description: "Commande initiale passée par le client",
        required: true,
        optional: false,
      },
      {
        step: "PAYMENT_TERMS_SET",
        stepKey: "PAYMENT_TERMS_SET",
        label: "Conditions de paiement définies",
        description: "Les conditions de paiement ont été définies",
        required: true,
        optional: false,
        dependsOn: ["ORDER_PLACED"],
      },
      {
        step: "INSPECTION_REQUESTED",
        stepKey: "INSPECTION_REQUESTED",
        label: "Inspection demandée",
        description: "Inspection demandée par le client (optionnel)",
        required: false,
        optional: true,
        dependsOn: ["PAYMENT_TERMS_SET"],
      },
      {
        step: "INSPECTION_COMPLETED",
        stepKey: "INSPECTION_COMPLETED",
        label: "Inspection terminée",
        description: "Inspection effectuée et validée",
        required: false,
        optional: true,
        dependsOn: ["INSPECTION_REQUESTED"],
      },
      {
        step: "BL_PREPARED",
        stepKey: "BL_PREPARED",
        label: "Bill of Lading préparé",
        description: "Bill of Lading préparé et émis",
        required: true,
        optional: false,
        dependsOn: ["PAYMENT_TERMS_SET"],
        requiredDocuments: ["BL"],
      },
      {
        step: "PAYMENT_RECEIVED",
        stepKey: "PAYMENT_RECEIVED",
        label: "Paiement reçu",
        description: "Paiement du client reçu selon les conditions",
        required: true,
        optional: false,
        dependsOn: ["PAYMENT_TERMS_SET"],
      },
      {
        step: "DOCUMENTS_RECEIVED",
        stepKey: "DOCUMENTS_RECEIVED",
        label: "Documents reçus",
        description: "Réception de tous les documents nécessaires",
        required: true,
        optional: false,
        dependsOn: ["BL_PREPARED"],
        requiredDocuments: ["CERTIFICAT_ORIGINE", "FACTURE_COMMERCIALE"],
      },
      {
        step: "INVOICE_ISSUED",
        stepKey: "INVOICE_ISSUED",
        label: "Facture émise",
        description: "Facture émise au client ou à Amen Global",
        required: true,
        optional: false,
        dependsOn: ["DOCUMENTS_RECEIVED"],
      },
      {
        step: "PORT_ARRIVAL",
        stepKey: "PORT_ARRIVAL",
        label: "Arrivée au port",
        description: "Arrivée du produit au port de destination",
        required: true,
        optional: false,
        dependsOn: ["BL_PREPARED"],
      },
      {
        step: "CUSTOMS_CLEARANCE",
        stepKey: "CUSTOMS_CLEARANCE",
        label: "Dédouanement",
        description: "Dédouanement effectué",
        required: true,
        optional: false,
        dependsOn: ["PORT_ARRIVAL"],
      },
      {
        step: "INTERMEDIATE_TRANSIT",
        stepKey: "INTERMEDIATE_TRANSIT",
        label: "Transit intermédiaire",
        description: "Transit intermédiaire avec dédouanement puis réexpédition (ex: Dubai pour inspection)",
        required: false,
        optional: true,
        dependsOn: ["CUSTOMS_CLEARANCE"],
      },
      {
        step: "HOMOLOGATION",
        stepKey: "HOMOLOGATION",
        label: "Homologation",
        description: "Homologation validée",
        required: true,
        optional: false,
        dependsOn: ["CUSTOMS_CLEARANCE", "INTERMEDIATE_TRANSIT"],
      },
      {
        step: "LOGISTICS_STARTED",
        stepKey: "LOGISTICS_STARTED",
        label: "Logistique démarrée",
        description: "Transfert à Amen Global pour logistique",
        required: true,
        optional: false,
        dependsOn: ["HOMOLOGATION"],
      },
      {
        step: "COMPLETED",
        stepKey: "COMPLETED",
        label: "Terminé",
        description: "Workflow terminé",
        required: true,
        optional: false,
        dependsOn: ["LOGISTICS_STARTED"],
      },
    ],
  }
}

/**
 * Workflow pour vente triangulaire
 */
function getTriangularWorkflow(): WorkflowDefinition {
  return {
    name: "Vente Triangulaire",
    description: "Workflow pour les ventes triangulaires avec fournisseur",
    steps: [
      {
        step: "ORDER_PLACED",
        stepKey: "ORDER_PLACED",
        label: "Commande passée",
        description: "Commande initiale passée par le client",
        required: true,
        optional: false,
      },
      {
        step: "PAYMENT_TERMS_SET",
        stepKey: "PAYMENT_TERMS_SET",
        label: "Conditions de paiement définies",
        description: "Les conditions de paiement ont été définies",
        required: true,
        optional: false,
        dependsOn: ["ORDER_PLACED"],
      },
      {
        step: "CLIENT_PAYMENT_RECEIVED",
        stepKey: "CLIENT_PAYMENT_RECEIVED",
        label: "Paiement client reçu",
        description: "Paiement du client final reçu",
        required: true,
        optional: false,
        dependsOn: ["PAYMENT_TERMS_SET"],
      },
      {
        step: "SUPPLIER_PAYMENT_SENT",
        stepKey: "SUPPLIER_PAYMENT_SENT",
        label: "Paiement fournisseur envoyé",
        description: "Paiement envoyé au fournisseur",
        required: true,
        optional: false,
        dependsOn: ["CLIENT_PAYMENT_RECEIVED"],
      },
      {
        step: "SUPPLIER_INVOICE_RECEIVED",
        stepKey: "SUPPLIER_INVOICE_RECEIVED",
        label: "Facture fournisseur reçue",
        description: "Facture du fournisseur reçue",
        required: true,
        optional: false,
        dependsOn: ["SUPPLIER_PAYMENT_SENT"],
      },
      {
        step: "SUPPLIER_DOCUMENTS_RECEIVED",
        stepKey: "SUPPLIER_DOCUMENTS_RECEIVED",
        label: "Documents fournisseur reçus",
        description: "Documents du fournisseur reçus",
        required: true,
        optional: false,
        dependsOn: ["SUPPLIER_INVOICE_RECEIVED"],
        requiredDocuments: ["FACTURE_COMMERCIALE", "CERTIFICAT_ORIGINE"],
      },
      {
        step: "BL_PREPARED_FOR_SUPPLIER",
        stepKey: "BL_PREPARED_FOR_SUPPLIER",
        label: "B/L préparé pour fournisseur",
        description: "Bill of Lading préparé pour le fournisseur",
        required: true,
        optional: false,
        dependsOn: ["SUPPLIER_DOCUMENTS_RECEIVED"],
        requiredDocuments: ["BL"],
      },
      {
        step: "INSPECTION_REQUESTED",
        stepKey: "INSPECTION_REQUESTED",
        label: "Inspection demandée",
        description: "Inspection demandée par le client (optionnel)",
        required: false,
        optional: true,
        dependsOn: ["BL_PREPARED_FOR_SUPPLIER"],
      },
      {
        step: "INSPECTION_COMPLETED",
        stepKey: "INSPECTION_COMPLETED",
        label: "Inspection terminée",
        description: "Inspection effectuée et validée",
        required: false,
        optional: true,
        dependsOn: ["INSPECTION_REQUESTED"],
      },
      {
        step: "BL_CHANGED_FOR_CLIENT",
        stepKey: "BL_CHANGED_FOR_CLIENT",
        label: "B/L changé pour client",
        description: "Bill of Lading modifié pour le client final",
        required: true,
        optional: false,
        dependsOn: ["BL_PREPARED_FOR_SUPPLIER"],
        requiredDocuments: ["BL"],
      },
      {
        step: "DOCUMENTS_RECEIVED",
        stepKey: "DOCUMENTS_RECEIVED",
        label: "Documents client reçus",
        description: "Documents préparés pour le client final",
        required: true,
        optional: false,
        dependsOn: ["BL_CHANGED_FOR_CLIENT"],
      },
      {
        step: "INVOICE_ISSUED_TO_CLIENT",
        stepKey: "INVOICE_ISSUED_TO_CLIENT",
        label: "Facture émise au client",
        description: "Facture émise au client final",
        required: true,
        optional: false,
        dependsOn: ["DOCUMENTS_RECEIVED"],
      },
      {
        step: "PORT_ARRIVAL",
        stepKey: "PORT_ARRIVAL",
        label: "Arrivée au port",
        description: "Arrivée du produit au port de destination",
        required: true,
        optional: false,
        dependsOn: ["BL_CHANGED_FOR_CLIENT"],
      },
      {
        step: "CUSTOMS_CLEARANCE",
        stepKey: "CUSTOMS_CLEARANCE",
        label: "Dédouanement",
        description: "Dédouanement effectué",
        required: true,
        optional: false,
        dependsOn: ["PORT_ARRIVAL"],
      },
      {
        step: "INTERMEDIATE_TRANSIT",
        stepKey: "INTERMEDIATE_TRANSIT",
        label: "Transit intermédiaire",
        description: "Transit intermédiaire avec dédouanement puis réexpédition (ex: Dubai pour inspection)",
        required: false,
        optional: true,
        dependsOn: ["CUSTOMS_CLEARANCE"],
      },
      {
        step: "HOMOLOGATION",
        stepKey: "HOMOLOGATION",
        label: "Homologation",
        description: "Homologation validée",
        required: true,
        optional: false,
        dependsOn: ["CUSTOMS_CLEARANCE", "INTERMEDIATE_TRANSIT"],
      },
      {
        step: "LOGISTICS_STARTED",
        stepKey: "LOGISTICS_STARTED",
        label: "Logistique démarrée",
        description: "Transfert à Amen Global pour logistique",
        required: true,
        optional: false,
        dependsOn: ["HOMOLOGATION"],
      },
      {
        step: "COMPLETED",
        stepKey: "COMPLETED",
        label: "Terminé",
        description: "Workflow terminé",
        required: true,
        optional: false,
        dependsOn: ["LOGISTICS_STARTED"],
      },
    ],
  }
}

/**
 * Vérifie si on peut passer à l'étape suivante
 */
export async function canProceedToStep(
  currentStep: WorkflowStep | string,
  nextStep: WorkflowStep | string,
  workflow: { completedSteps: any; currentStep: WorkflowStep | string },
  saleType: SaleType = "DIRECTE"
): Promise<{ canProceed: boolean; reason?: string }> {
  const workflowDef = await getWorkflowForSaleType(saleType)
  const nextStepDef = workflowDef.steps.find(
    (s) => s.step === nextStep || s.stepKey === nextStep
  )

  if (!nextStepDef) {
    return { canProceed: false, reason: "Étape invalide" }
  }

  // Vérifier les dépendances
  if (nextStepDef.dependsOn && nextStepDef.dependsOn.length > 0) {
    const completedSteps = Array.isArray(workflow.completedSteps)
      ? (workflow.completedSteps as string[])
      : []

    // Une étape est accessible seulement si TOUTES ses dépendances sont complétées
    // L'étape actuelle non complétée ne compte pas comme dépendance satisfaite
    const missingDeps = nextStepDef.dependsOn.filter(
      (dep) => !completedSteps.includes(dep)
    )

    if (missingDeps.length > 0) {
      return {
        canProceed: false,
        reason: `Étapes dépendantes non complétées: ${missingDeps.join(", ")}`,
      }
    }
  }

  // Vérifier que l'étape actuelle est bien complétée
  if (currentStep !== workflow.currentStep) {
    return { canProceed: false, reason: "L'étape actuelle doit être complétée d'abord" }
  }

  return { canProceed: true }
}

/**
 * Vérifie si on peut passer à l'étape suivante avec validation complète
 */
export async function canProceedToStepWithValidation(
  currentStep: WorkflowStep | string,
  nextStep: WorkflowStep | string,
  workflow: {
    completedSteps: any
    currentStep: WorkflowStep | string
    clientPaymentStatus?: string
    supplierPaymentStatus?: string
    paymentSchedule?: any[]
    incoterm?: Incoterm | null
  },
  saleType: SaleType
): Promise<{ canProceed: boolean; reason?: string }> {
  // Validation de base
  const basicCheck = await canProceedToStep(currentStep, nextStep, workflow, saleType)
  if (!basicCheck.canProceed) {
    return basicCheck
  }

  // Vérification des paiements
  const paymentCheck = checkPaymentRequirements(
    typeof nextStep === "string" ? nextStep : String(nextStep),
    workflow,
    saleType
  )
  if (!paymentCheck.canProceed) {
    return paymentCheck
  }

  // Validation des Incoterms (optionnel, peut être ignoré si incoterm non défini)
  if (workflow.incoterm) {
    const incotermCheck = validateIncotermForSaleType(workflow.incoterm, saleType)
    if (!incotermCheck.isValid) {
      return { canProceed: false, reason: incotermCheck.reason }
    }
  }

  return { canProceed: true }
}

/**
 * Retourne les documents requis pour une étape
 */
export async function getRequiredDocuments(
  step: WorkflowStep | string,
  saleType: SaleType
): Promise<string[]> {
  const workflowDef = await getWorkflowForSaleType(saleType)
  const stepDef = workflowDef.steps.find((s) => s.step === step || s.stepKey === step)
  return stepDef?.requiredDocuments || []
}

/**
 * Valide la complétion d'une étape
 */
export async function validateStepCompletion(
  step: WorkflowStep | string,
  workflow: {
    completedSteps: any
    currentStep: WorkflowStep | string
    documents?: Array<{ step: WorkflowStep | string; documentType: string }>
  },
  saleType: SaleType
): Promise<{ isValid: boolean; errors: string[] }> {
  const errors: string[] = []
  const workflowDef = await getWorkflowForSaleType(saleType)
  const stepDef = workflowDef.steps.find((s) => s.step === step || s.stepKey === step)

  if (!stepDef) {
    return { isValid: false, errors: ["Étape invalide"] }
  }

  // Vérifier les documents requis
  if (stepDef.requiredDocuments && stepDef.requiredDocuments.length > 0) {
    const stepDocuments =
      workflow.documents?.filter(
        (d) => d.step === step || (typeof step === "string" && d.step === step)
      ) || []
    const documentTypes = stepDocuments.map((d) => d.documentType)

    const missingDocs = stepDef.requiredDocuments.filter((reqDoc) => !documentTypes.includes(reqDoc as any))

    if (missingDocs.length > 0) {
      errors.push(`Documents manquants: ${missingDocs.join(", ")}`)
    }
  }

  // Vérifier les dépendances
  if (stepDef.dependsOn && stepDef.dependsOn.length > 0) {
    const completedSteps = Array.isArray(workflow.completedSteps)
      ? (workflow.completedSteps as string[])
      : []

    // Une étape est valide seulement si TOUTES ses dépendances sont complétées
    const missingDeps = stepDef.dependsOn.filter(
      (dep) => !completedSteps.includes(dep)
    )

    if (missingDeps.length > 0) {
      errors.push(`Étapes dépendantes non complétées: ${missingDeps.join(", ")}`)
    }
  }

  return { isValid: errors.length === 0, errors }
}

/**
 * Valide les Incoterms selon le type de vente
 */
export function validateIncotermForSaleType(incoterm: Incoterm | null, saleType: SaleType): {
  isValid: boolean
  reason?: string
} {
  if (!incoterm) {
    return { isValid: true } // Incoterm optionnel
  }

  // Pour les ventes triangulaires, certains Incoterms sont plus adaptés
  if (saleType === "TRIANGULAIRE") {
    // Les Incoterms FOB et CIF sont généralement préférés pour les ventes triangulaires
    if (incoterm === "EXW" || incoterm === "DDP") {
      return {
        isValid: false,
        reason: "EXW et DDP ne sont généralement pas recommandés pour les ventes triangulaires",
      }
    }
  }

  return { isValid: true }
}

/**
 * Vérifie si les paiements requis sont complétés avant de passer à une étape
 */
export function checkPaymentRequirements(
  step: string,
  workflow: {
    clientPaymentStatus?: string
    supplierPaymentStatus?: string
    paymentSchedule?: any[]
  },
  saleType: SaleType
): { canProceed: boolean; reason?: string } {
  // Étapes qui nécessitent un paiement client
  const clientPaymentSteps: string[] = [
    "BL_PREPARED",
    "BL_PREPARED_FOR_SUPPLIER",
    "DOCUMENTS_RECEIVED",
    "INVOICE_ISSUED",
  ]

  // Étapes qui nécessitent un paiement fournisseur (triangulaire)
  const supplierPaymentSteps: string[] = [
    "SUPPLIER_INVOICE_RECEIVED",
    "SUPPLIER_DOCUMENTS_RECEIVED",
  ]

  if (clientPaymentSteps.includes(step)) {
    if (saleType === "TRIANGULAIRE") {
      if (workflow.clientPaymentStatus !== "COMPLETED" && workflow.clientPaymentStatus !== "PARTIAL") {
        return {
          canProceed: false,
          reason: "Le paiement client doit être reçu avant cette étape",
        }
      }
    } else {
      if (workflow.clientPaymentStatus !== "COMPLETED" && workflow.clientPaymentStatus !== "PARTIAL") {
        return {
          canProceed: false,
          reason: "Le paiement doit être reçu avant cette étape",
        }
      }
    }
  }

  if (supplierPaymentSteps.includes(step) && saleType === "TRIANGULAIRE") {
    if (workflow.supplierPaymentStatus !== "COMPLETED") {
      return {
        canProceed: false,
        reason: "Le paiement fournisseur doit être envoyé avant cette étape",
      }
    }
  }

  return { canProceed: true }
}

/**
 * Calcule les échéances de paiement selon la méthode
 */
export function calculatePaymentSchedule(
  amount: number,
  method: PaymentMethod
): Array<{ amount: number; dueDate: Date; status: "PENDING" | "PAID"; paidDate?: Date }> {
  const schedule: Array<{ amount: number; dueDate: Date; status: "PENDING" | "PAID"; paidDate?: Date }> = []
  const now = new Date()

  switch (method) {
    case PaymentMethod.ADVANCE_30_70:
      schedule.push({
        amount: amount * 0.3,
        dueDate: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000), // 7 jours
        status: "PENDING",
      })
      schedule.push({
        amount: amount * 0.7,
        dueDate: new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000), // 60 jours (approximatif)
        status: "PENDING",
      })
      break
    case PaymentMethod.ADVANCE_50_50:
      schedule.push({
        amount: amount * 0.5,
        dueDate: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000), // 7 jours
        status: "PENDING",
      })
      schedule.push({
        amount: amount * 0.5,
        dueDate: new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000), // 60 jours
        status: "PENDING",
      })
      break
    case PaymentMethod.ADVANCE_70_30:
      schedule.push({
        amount: amount * 0.7,
        dueDate: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000), // 7 jours
        status: "PENDING",
      })
      schedule.push({
        amount: amount * 0.3,
        dueDate: new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000), // 60 jours
        status: "PENDING",
      })
      break
    case PaymentMethod.FULL_PAYMENT_TT:
      schedule.push({
        amount: amount,
        dueDate: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000), // 7 jours
        status: "PENDING",
      })
      break
    case PaymentMethod.LETTER_OF_CREDIT:
      schedule.push({
        amount: amount,
        dueDate: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000), // 30 jours
        status: "PENDING",
      })
      break
    default:
      schedule.push({
        amount: amount,
        dueDate: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000), // 30 jours par défaut
        status: "PENDING",
      })
  }

  return schedule
}

