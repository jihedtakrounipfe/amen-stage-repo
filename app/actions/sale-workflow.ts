"use server"

import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { BusinessUnit, Incoterm, IssueType, IssueSeverity, IssueStatus, DocumentType, PaymentMethod, PaymentStatus, SaleType } from "@prisma/client"
import { WorkflowStep } from "@/lib/prisma-enums"

// TransitType est défini dans le schéma mais peut ne pas être exporté par Prisma Client
// On utilise un type local pour l'instant
type TransitType = "INSPECTION" | "COMPLIANCE" | "STORAGE" | "OTHER"
import { uploadToBlob, deleteFromBlob } from "@/lib/vercel-blob"
import { checkMediaFile, rejectUnsafeUpload } from "@/lib/document-file-policy"
import { calculatePaymentSchedule } from "@/lib/workflow-engine"
import { triggerWorkflowNotifications } from "@/lib/notification-engine"
import { NotificationTrigger } from "@prisma/client"

export async function createSaleWorkflow(data: {
  saleId: string
  incoterm?: Incoterm
  inspectionRequested?: boolean
  businessUnit?: BusinessUnit
}) {
  try {
    const user = await getSessionUser()
    const bu = data.businessUnit ?? BusinessUnit.TRADING
    await assertPermission(user.id, `${bu.toLowerCase()}:ventes:update`)

    const sale = await prisma.sale.findUnique({ where: { id: data.saleId } })
    if (!sale) {
      return { error: "Vente introuvable" }
    }

    // Vérifier si un workflow existe déjà
    const existing = await prisma.saleWorkflow.findUnique({
      where: { saleId: data.saleId },
    })

    if (existing) {
      return { error: "Un workflow existe déjà pour cette vente" }
    }

    const workflow = await prisma.saleWorkflow.create({
      data: {
        saleId: data.saleId,
        incoterm: data.incoterm,
        inspectionRequested: data.inspectionRequested ?? false,
        inspectionRequired: data.inspectionRequested ?? false,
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

    revalidatePath(`/admin/${bu.toLowerCase()}/ventes/${data.saleId}`)
    return { success: true, workflow }
  } catch (error: any) {
    console.error("Error creating sale workflow:", error)
    return { error: error.message || "Erreur lors de la création du workflow" }
  }
}

export async function updateWorkflowStep(
  workflowId: string,
  data: {
    step: WorkflowStep | string // Support String pour workflows dynamiques
    notes?: string
    stepData?: any // Données spécifiques à l'étape
  }
) {
  try {
    const user = await getSessionUser()
    const workflow = await prisma.saleWorkflow.findUnique({
      where: { id: workflowId },
      include: { sale: true },
    })

    if (!workflow) {
      return { error: "Workflow introuvable" }
    }

    await assertPermission(
      user.id,
      `${workflow.sale.businessUnit.toLowerCase()}:ventes:update`
    )

    const completedSteps = Array.isArray(workflow.completedSteps)
      ? [...(workflow.completedSteps as string[]), data.step]
      : [data.step]

    const timeline = Array.isArray(workflow.timeline)
      ? [
          ...(workflow.timeline as any[]),
          {
            step: data.step,
            date: new Date().toISOString(),
            user: user.id,
            notes: data.notes || "",
            data: data.stepData,
          },
        ]
      : [
          {
            step: data.step,
            date: new Date().toISOString(),
            user: user.id,
            notes: data.notes || "",
            data: data.stepData,
          },
        ]

    // Mettre à jour les données spécifiques selon l'étape
    const updateData: any = {
      currentStep: data.step,
      completedSteps,
      timeline,
    }

    if (data.step === WorkflowStep.INSPECTION_COMPLETED && data.stepData) {
      updateData.inspectionDate = data.stepData.date
        ? new Date(data.stepData.date)
        : new Date()
      updateData.inspectionResult = data.stepData.result
    }

    if (data.step === WorkflowStep.BL_PREPARED && data.stepData) {
      updateData.blNumber = data.stepData.blNumber
      updateData.blDate = data.stepData.blDate ? new Date(data.stepData.blDate) : new Date()
    }

    if (data.step === WorkflowStep.BL_AMENDED && data.stepData) {
      updateData.blAmended = true
      const amendments = Array.isArray(workflow.blAmendments)
        ? [...(workflow.blAmendments as any[]), data.stepData]
        : [data.stepData]
      updateData.blAmendments = amendments
    }

    if (data.step === WorkflowStep.INVOICE_ISSUED && data.stepData) {
      updateData.invoiceRecipient = data.stepData.recipient
      updateData.invoiceIssuedAt = new Date()
    }

    if (data.step === WorkflowStep.PORT_ARRIVAL && data.stepData) {
      updateData.portArrivalDate = data.stepData.date
        ? new Date(data.stepData.date)
        : new Date()
    }

    if (data.step === WorkflowStep.CUSTOMS_CLEARANCE && data.stepData) {
      updateData.customsClearanceDate = data.stepData.date
        ? new Date(data.stepData.date)
        : new Date()
    }

    if (data.step === WorkflowStep.HOMOLOGATION && data.stepData) {
      updateData.homologationDate = data.stepData.date
        ? new Date(data.stepData.date)
        : new Date()
    }

    if (data.step === WorkflowStep.LOGISTICS_STARTED && data.stepData) {
      updateData.logisticsStartDate = new Date()
    }

    // Gestion des étapes triangulaires
    if (data.step === WorkflowStep.SUPPLIER_INVOICE_RECEIVED && data.stepData) {
      updateData.supplierInvoiceReceived = true
      updateData.supplierInvoiceNumber = data.stepData.invoiceNumber
      updateData.supplierInvoiceDate = data.stepData.date ? new Date(data.stepData.date) : new Date()
    }

    if (data.step === WorkflowStep.BL_PREPARED_FOR_SUPPLIER && data.stepData) {
      updateData.supplierBlNumber = data.stepData.blNumber
      updateData.supplierBlDate = data.stepData.blDate ? new Date(data.stepData.blDate) : new Date()
    }

    if (data.step === WorkflowStep.BL_CHANGED_FOR_CLIENT && data.stepData) {
      updateData.clientBlNumber = data.stepData.blNumber
      updateData.clientBlDate = data.stepData.blDate ? new Date(data.stepData.blDate) : new Date()
    }

    if (data.step === WorkflowStep.INVOICE_ISSUED_TO_CLIENT && data.stepData) {
      updateData.invoiceRecipient = "CLIENT"
      updateData.invoiceIssuedAt = new Date()
    }

    const updated = await prisma.saleWorkflow.update({
      where: { id: workflowId },
      data: updateData,
    })

    // Déclencher automatiquement les notifications admin (pas les clients)
    try {
      await triggerWorkflowNotifications(
        workflowId,
        NotificationTrigger.STEP_COMPLETED,
        {
          stepKey: data.step,
          saleId: workflow.saleId,
          ...data.stepData,
        },
        { notifyClient: false } // Seulement admins par défaut
      )
    } catch (error: any) {
      console.error("Error triggering workflow notifications:", error)
      // Ne pas bloquer la mise à jour si les notifications échouent
    }

    revalidatePath(`/admin/${workflow.sale.businessUnit.toLowerCase()}/ventes/${workflow.saleId}`)
    return { success: true, workflow: updated }
  } catch (error: any) {
    console.error("Error updating workflow step:", error)
    return { error: error.message || "Erreur lors de la mise à jour de l'étape" }
  }
}

export async function addWorkflowDocument(
  workflowId: string,
  data: {
    step: WorkflowStep
    documentType: DocumentType
    file: File
    name: string
    receivedDate?: Date
    issuedBy?: string
    notes?: string
  }
) {
  try {
    const user = await getSessionUser()
    const workflow = await prisma.saleWorkflow.findUnique({
      where: { id: workflowId },
      include: { sale: true },
    })

    if (!workflow) {
      return { error: "Workflow introuvable" }
    }

    await assertPermission(
      user.id,
      `${workflow.sale.businessUnit.toLowerCase()}:ventes:update`
    )

    const unsafe = await rejectUnsafeUpload(data.file)
    if (unsafe) {
      return { error: unsafe }
    }

    // Upload vers TRADING_ENT/workflows/ (extension déjà en liste blanche via rejectUnsafeUpload)
    const timestamp = Date.now()
    const fileExtension = (data.file.name.split('.').pop() || 'pdf').toLowerCase()
    const fileName = `workflow-doc-${timestamp}.${fileExtension}`
    const blobPathPrefix = "TRADING_ENT/workflows"

    // Upload to Vercel Blob avec préfixe de chemin
    const blob = await uploadToBlob(fileName, data.file, {
      access: "public",
      pathPrefix: blobPathPrefix,
      addRandomSuffix: true,
    })

    const document = await prisma.workflowDocument.create({
      data: {
        workflowId,
        step: data.step,
        documentType: data.documentType,
        name: data.name,
        url: blob.url,
        size: data.file.size,
        mimeType: data.file.type,
        receivedDate: data.receivedDate || new Date(),
        issuedBy: data.issuedBy,
        notes: data.notes,
      },
    })

    revalidatePath(
      `/admin/${workflow.sale.businessUnit.toLowerCase()}/ventes/${workflow.saleId}`
    )
    return { success: true, document }
  } catch (error: any) {
    console.error("Error adding workflow document:", error)
    return { error: error.message || "Erreur lors de l'ajout du document" }
  }
}

export async function createWorkflowIssue(
  workflowId: string,
  data: {
    type: IssueType
    severity: IssueSeverity
    title: string
    description: string
    step: WorkflowStep
    documents?: string[]
  }
) {
  try {
    const user = await getSessionUser()
    const workflow = await prisma.saleWorkflow.findUnique({
      where: { id: workflowId },
      include: { sale: true },
    })

    if (!workflow) {
      return { error: "Workflow introuvable" }
    }

    await assertPermission(
      user.id,
      `${workflow.sale.businessUnit.toLowerCase()}:ventes:update`
    )

    const issue = await prisma.workflowIssue.create({
      data: {
        workflowId,
        type: data.type,
        severity: data.severity,
        status: IssueStatus.OPEN,
        title: data.title,
        description: data.description,
        step: data.step,
        documents: data.documents || [],
      },
    })

    revalidatePath(
      `/admin/${workflow.sale.businessUnit.toLowerCase()}/ventes/${workflow.saleId}`
    )
    return { success: true, issue }
  } catch (error: any) {
    console.error("Error creating workflow issue:", error)
    return { error: error.message || "Erreur lors de la création du problème" }
  }
}

export async function updateWorkflowIssue(
  issueId: string,
  data: {
    status?: IssueStatus
    resolution?: string
    resolvedBy?: string
  }
) {
  try {
    const user = await getSessionUser()
    const issue = await prisma.workflowIssue.findUnique({
      where: { id: issueId },
      include: { workflow: { include: { sale: true } } },
    })

    if (!issue) {
      return { error: "Problème introuvable" }
    }

    await assertPermission(
      user.id,
      `${issue.workflow.sale.businessUnit.toLowerCase()}:ventes:update`
    )

    const updateData: any = {}
    if (data.status) updateData.status = data.status
    if (data.resolution) updateData.resolution = data.resolution
    if (data.resolvedBy) updateData.resolvedBy = data.resolvedBy
    if (data.status === IssueStatus.RESOLVED || data.status === IssueStatus.CLOSED) {
      updateData.resolvedAt = new Date()
      if (!data.resolvedBy) updateData.resolvedBy = user.id
    }

    const updated = await prisma.workflowIssue.update({
      where: { id: issueId },
      data: updateData,
    })

    revalidatePath(
      `/admin/${issue.workflow.sale.businessUnit.toLowerCase()}/ventes/${issue.workflow.saleId}`
    )
    return { success: true, issue: updated }
  } catch (error: any) {
    console.error("Error updating workflow issue:", error)
    return { error: error.message || "Erreur lors de la mise à jour du problème" }
  }
}

export async function getWorkflowTimeline(workflowId: string) {
  const user = await getSessionUser()
  try {
    const workflow = await prisma.saleWorkflow.findUnique({
      where: { id: workflowId },
      include: {
        sale: true,
        issues: {
          where: { status: { in: [IssueStatus.OPEN, IssueStatus.IN_PROGRESS] } },
          orderBy: { createdAt: "desc" },
        },
        documents: {
          orderBy: { createdAt: "desc" },
        },
      },
    })

    if (!workflow) {
      return { error: "Workflow introuvable" }
    }

    await assertPermission(user.id, `${workflow.sale.businessUnit.toLowerCase()}:ventes:read`)

    return { success: true, workflow }
  } catch (error: any) {
    console.error("Error getting workflow timeline:", error)
    return { error: error.message || "Erreur lors de la récupération de la timeline" }
  }
}

export async function updateSaleWorkflow(
  workflowId: string,
  data: {
    incoterm?: Incoterm | null
    inspectionRequested?: boolean
  }
) {
  try {
    const user = await getSessionUser()
    const workflow = await prisma.saleWorkflow.findUnique({
      where: { id: workflowId },
      include: { sale: true },
    })

    if (!workflow) {
      return { error: "Workflow introuvable" }
    }

    await assertPermission(
      user.id,
      `${workflow.sale.businessUnit.toLowerCase()}:ventes:update`
    )

    const updateData: any = {}
    if (data.incoterm !== undefined) {
      updateData.incoterm = data.incoterm
    }
    if (data.inspectionRequested !== undefined) {
      updateData.inspectionRequested = data.inspectionRequested
      updateData.inspectionRequired = data.inspectionRequested
    }

    const updated = await prisma.saleWorkflow.update({
      where: { id: workflowId },
      data: updateData,
    })

    revalidatePath(`/admin/${workflow.sale.businessUnit.toLowerCase()}/ventes/${workflow.saleId}`)
    return { success: true, workflow: updated }
  } catch (error: any) {
    console.error("Error updating sale workflow:", error)
    return { error: error.message || "Erreur lors de la mise à jour du workflow" }
  }
}

export async function syncWithAmenGlobal(workflowId: string) {
  try {
    const user = await getSessionUser()
    const workflow = await prisma.saleWorkflow.findUnique({
      where: { id: workflowId },
      include: { sale: { include: { client: true, vehicle: true, product: true } } },
    })

    if (!workflow) {
      return { error: "Workflow introuvable" }
    }

    await assertPermission(user.id, "trading:ventes:update")

    // Si le workflow est à l'étape LOGISTICS_STARTED, créer le dossier Amen Global
    if (workflow.currentStep === WorkflowStep.LOGISTICS_STARTED) {
      const { createAmenDossierFromWorkflow } = await import("./amen-integration")
      const result = await createAmenDossierFromWorkflow(workflowId)
      
      if (result.error) {
        return { error: result.error }
      }

      return { success: true, message: "Dossier Amen Global créé et synchronisé", dossier: result.dossier }
    }

    return { success: true, message: "Synchronisation avec Amen Global initiée" }
  } catch (error: any) {
    console.error("Error syncing with Amen Global:", error)
    return { error: error.message || "Erreur lors de la synchronisation" }
  }
}

export async function updatePaymentTerms(
  workflowId: string,
  data: {
    paymentMethod: PaymentMethod
    paymentTerms?: any
    amount: number
  }
) {
  try {
    const user = await getSessionUser()
    const workflow = await prisma.saleWorkflow.findUnique({
      where: { id: workflowId },
      include: { sale: true },
    })

    if (!workflow) {
      return { error: "Workflow introuvable" }
    }

    await assertPermission(
      user.id,
      `${workflow.sale.businessUnit.toLowerCase()}:ventes:update`
    )

    const schedule = calculatePaymentSchedule(data.amount, data.paymentMethod)

    const updated = await prisma.saleWorkflow.update({
      where: { id: workflowId },
      data: {
        paymentMethod: data.paymentMethod,
        paymentTerms: data.paymentTerms || {},
        paymentSchedule: schedule,
      },
    })

    // Mettre à jour l'étape si nécessaire
    const completedSteps = Array.isArray(workflow.completedSteps)
      ? (workflow.completedSteps as string[])
      : []

    if (!completedSteps.includes(WorkflowStep.PAYMENT_TERMS_SET)) {
      await updateWorkflowStep(workflowId, {
        step: WorkflowStep.PAYMENT_TERMS_SET,
        notes: "Conditions de paiement définies",
      })
    }

    revalidatePath(`/admin/${workflow.sale.businessUnit.toLowerCase()}/ventes/${workflow.saleId}`)
    return { success: true, workflow: updated }
  } catch (error: any) {
    console.error("Error updating payment terms:", error)
    return { error: error.message || "Erreur lors de la mise à jour des conditions de paiement" }
  }
}

export async function recordPayment(
  workflowId: string,
  data: {
    type: "CLIENT" | "SUPPLIER"
    amount: number
    date: Date
    method?: string
    reference?: string
    notes?: string
  }
) {
  try {
    const user = await getSessionUser()
    const workflow = await prisma.saleWorkflow.findUnique({
      where: { id: workflowId },
      include: { sale: true },
    })

    if (!workflow) {
      return { error: "Workflow introuvable" }
    }

    await assertPermission(
      user.id,
      `${workflow.sale.businessUnit.toLowerCase()}:ventes:update`
    )

    const paymentRecord = {
      date: data.date.toISOString(),
      amount: data.amount,
      method: data.method || "TT",
      reference: data.reference,
      notes: data.notes,
      recordedBy: user.id,
    }

    let updateData: any = {}
    let paymentStatus: PaymentStatus = PaymentStatus.PENDING

    if (data.type === "CLIENT") {
      const clientPayments = Array.isArray(workflow.clientPayments)
        ? [...(workflow.clientPayments as any[]), paymentRecord]
        : [paymentRecord]

      const totalPaid = clientPayments.reduce((sum: number, p: any) => sum + (p.amount || 0), 0)
      const totalAmount = workflow.sale.amount

      if (totalPaid >= totalAmount) {
        paymentStatus = PaymentStatus.COMPLETED
      } else if (totalPaid > 0) {
        paymentStatus = PaymentStatus.PARTIAL
      }

      updateData.clientPayments = clientPayments
      updateData.clientPaymentStatus = paymentStatus

      // Mettre à jour l'étape si nécessaire
      if (paymentStatus === PaymentStatus.COMPLETED) {
        const completedSteps = Array.isArray(workflow.completedSteps)
          ? (workflow.completedSteps as string[])
          : [];
        if (workflow.sale.saleType === SaleType.TRIANGULAIRE) {
          if (!completedSteps.includes(WorkflowStep.CLIENT_PAYMENT_RECEIVED)) {
            await updateWorkflowStep(workflowId, {
              step: WorkflowStep.CLIENT_PAYMENT_RECEIVED,
              notes: "Paiement client complet reçu",
            })
          }
        } else {
          if (!completedSteps.includes(WorkflowStep.PAYMENT_RECEIVED)) {
            await updateWorkflowStep(workflowId, {
              step: WorkflowStep.PAYMENT_RECEIVED,
              notes: "Paiement complet reçu",
            })
          }
        }
      }
    } else {
      const supplierPayments = Array.isArray(workflow.supplierPayments)
        ? [...(workflow.supplierPayments as any[]), paymentRecord]
        : [paymentRecord]

      const totalPaid = supplierPayments.reduce((sum: number, p: any) => sum + (p.amount || 0), 0)
      // Pour le fournisseur, on peut avoir un montant différent
      const supplierAmount = (workflow.paymentTerms as any)?.supplierAmount || workflow.sale.amount

      if (totalPaid >= supplierAmount) {
        paymentStatus = PaymentStatus.COMPLETED
      } else if (totalPaid > 0) {
        paymentStatus = PaymentStatus.PARTIAL
      }

      updateData.supplierPayments = supplierPayments
      updateData.supplierPaymentStatus = paymentStatus

      // Mettre à jour l'étape si nécessaire
      if (paymentStatus === PaymentStatus.COMPLETED) {
        const completedSteps = Array.isArray(workflow.completedSteps)
          ? (workflow.completedSteps as string[])
          : []

        if (!completedSteps.includes(WorkflowStep.SUPPLIER_PAYMENT_SENT)) {
          await updateWorkflowStep(workflowId, {
            step: WorkflowStep.SUPPLIER_PAYMENT_SENT,
            notes: "Paiement fournisseur envoyé",
          })
        }
      }
    }

    const updated = await prisma.saleWorkflow.update({
      where: { id: workflowId },
      data: updateData,
    })

    revalidatePath(`/admin/${workflow.sale.businessUnit.toLowerCase()}/ventes/${workflow.saleId}`)
    return { success: true, workflow: updated, paymentStatus }
  } catch (error: any) {
    console.error("Error recording payment:", error)
    return { error: error.message || "Erreur lors de l'enregistrement du paiement" }
  }
}

export async function addIntermediateTransit(
  workflowId: string,
  data: {
    type: TransitType
    location: string
    startDate: Date
    endDate?: Date
    reason?: string
    documents?: string[]
  }
) {
  try {
    const user = await getSessionUser()
    const workflow = await prisma.saleWorkflow.findUnique({
      where: { id: workflowId },
      include: { sale: true },
    })

    if (!workflow) {
      return { error: "Workflow introuvable" }
    }

    await assertPermission(
      user.id,
      `${workflow.sale.businessUnit.toLowerCase()}:ventes:update`
    )

    const transitRecord = {
      id: `transit-${Date.now()}`,
      type: data.type,
      location: data.location,
      startDate: data.startDate.toISOString(),
      endDate: data.endDate?.toISOString(),
      reason: data.reason,
      documents: data.documents || [],
      createdAt: new Date().toISOString(),
      createdBy: user.id,
    }

    const intermediateTransit = Array.isArray(workflow.intermediateTransit)
      ? [...(workflow.intermediateTransit as any[]), transitRecord]
      : [transitRecord]

    const updated = await prisma.saleWorkflow.update({
      where: { id: workflowId },
      data: {
        intermediateTransit,
      },
    })

    // Mettre à jour l'étape si nécessaire
    const completedSteps = Array.isArray(workflow.completedSteps)
      ? (workflow.completedSteps as string[])
      : []

    if (!completedSteps.includes(WorkflowStep.INTERMEDIATE_TRANSIT)) {
      await updateWorkflowStep(workflowId, {
        step: WorkflowStep.INTERMEDIATE_TRANSIT,
        notes: `Transit intermédiaire à ${data.location}`,
        stepData: transitRecord,
      })
    }

    revalidatePath(`/admin/${workflow.sale.businessUnit.toLowerCase()}/ventes/${workflow.saleId}`)
    return { success: true, workflow: updated, transit: transitRecord }
  } catch (error: any) {
    console.error("Error adding intermediate transit:", error)
    return { error: error.message || "Erreur lors de l'ajout du transit intermédiaire" }
  }
}

export async function createClientBL(
  workflowId: string,
  data: {
    blNumber: string
    blDate: Date
    notes?: string
  }
) {
  try {
    const user = await getSessionUser()
    const workflow = await prisma.saleWorkflow.findUnique({
      where: { id: workflowId },
      include: { sale: true },
    })

    if (!workflow) {
      return { error: "Workflow introuvable" }
    }

    if (workflow.sale.saleType !== SaleType.TRIANGULAIRE) {
      return { error: "Cette fonction est uniquement pour les ventes triangulaires" }
    }

    await assertPermission(
      user.id,
      `${workflow.sale.businessUnit.toLowerCase()}:ventes:update`
    )

    const updated = await prisma.saleWorkflow.update({
      where: { id: workflowId },
      data: {
        clientBlNumber: data.blNumber,
        clientBlDate: data.blDate,
      },
    })

    // Mettre à jour l'étape
    await updateWorkflowStep(workflowId, {
      step: WorkflowStep.BL_CHANGED_FOR_CLIENT,
      notes: data.notes || "B/L client créé",
      stepData: {
        blNumber: data.blNumber,
        blDate: data.blDate.toISOString(),
      },
    })

    revalidatePath(`/admin/${workflow.sale.businessUnit.toLowerCase()}/ventes/${workflow.saleId}`)
    return { success: true, workflow: updated }
  } catch (error: any) {
    console.error("Error creating client BL:", error)
    return { error: error.message || "Erreur lors de la création du B/L client" }
  }
}

export async function getWorkflowSteps(saleType: SaleType, businessUnit?: BusinessUnit) {
  try {
    const { getWorkflowForSaleType } = await import("@/lib/workflow-engine")
    const workflowDef = await getWorkflowForSaleType(saleType, businessUnit)
    return { success: true, steps: workflowDef.steps, definition: workflowDef }
  } catch (error: any) {
    console.error("Error getting workflow steps:", error)
    return { error: error.message || "Erreur lors de la récupération des étapes" }
  }
}

export async function uploadWorkflowImage(formData: FormData) {
  try {
    const user = await getSessionUser()
    const file = formData.get("file") as File
    const workflowId = formData.get("workflowId") as string | null

    if (!file) {
      return { success: false, error: "Aucun fichier fourni" }
    }

    // Validation du fichier
    const maxSize = 5 * 1024 * 1024 // 5 MB
    if (file.size > maxSize) {
      return { success: false, error: "Le fichier est trop volumineux (max 5 MB)" }
    }

    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"]
    if (!allowedTypes.includes(file.type)) {
      return { success: false, error: "Type de fichier non autorisé. Formats acceptés : JPG, PNG, WEBP" }
    }
    const media = await checkMediaFile(file, "image", maxSize)
    if ("error" in media) {
      return { success: false, error: media.error }
    }

    // Déterminer le business unit
    let businessUnit: BusinessUnit = BusinessUnit.TRADING
    if (workflowId) {
      const workflow = await prisma.saleWorkflow.findUnique({
        where: { id: workflowId },
        include: { sale: true },
      })
      if (workflow) {
        businessUnit = workflow.sale.businessUnit
      }
    }

    await assertPermission(
      user.id,
      `${businessUnit.toLowerCase()}:ventes:update`
    )

    // Si on met à jour un workflow existant, supprimer l'ancienne image
    if (workflowId) {
      const existingWorkflow = await prisma.saleWorkflow.findUnique({
        where: { id: workflowId },
      })
      // Extraire l'image depuis le timeline
      const timeline = (existingWorkflow?.timeline as any) || []
      const imageEntry = Array.isArray(timeline) 
        ? timeline.find((entry: any) => entry.type === 'IMAGE_UPLOAD' && entry.image)
        : null
      
      if (imageEntry && imageEntry.image && imageEntry.image.includes('blob.vercel-storage.com')) {
        try {
          await deleteFromBlob(imageEntry.image)
          console.log(`✓ Ancienne image supprimée du blob storage: ${imageEntry.image}`)
        } catch (deleteError: any) {
          console.warn(`⚠️  Erreur lors de la suppression de l'ancienne image:`, deleteError.message)
          // Continuer même si la suppression échoue
        }
      }
    }

    // Générer un nom de fichier unique basé sur le timestamp et le nom original
    const timestamp = Date.now()
    const fileName = `workflow-${timestamp}.${media.extension}`

    // Upload vers TRADING_ENT/workflows/
    const blobPathPrefix = "TRADING_ENT/workflows"
    const blob = await uploadToBlob(fileName, file, {
      access: "public",
      pathPrefix: blobPathPrefix,
      addRandomSuffix: true,
    })

    // Si on met à jour un workflow existant, mettre à jour l'URL de l'image
    // Note: On stocke l'image dans un champ JSON pour l'instant
    // Si le schéma a un champ image dédié, on peut l'utiliser directement
    if (workflowId) {
      const workflow = await prisma.saleWorkflow.findUnique({
        where: { id: workflowId },
        include: { sale: true },
      })
      
      if (workflow) {
        // Stocker l'image dans le timeline avec une entrée spéciale
        const timeline = (workflow.timeline as any) || []
        // Supprimer l'ancienne entrée d'image si elle existe
        const filteredTimeline = Array.isArray(timeline) 
          ? timeline.filter((entry: any) => entry.type !== 'IMAGE_UPLOAD')
          : []
        // Ajouter la nouvelle entrée d'image
        const imageData = { 
          type: 'IMAGE_UPLOAD',
          image: blob.url, 
          uploadedAt: new Date().toISOString(),
          user: user.id,
        }
        
        await prisma.saleWorkflow.update({
          where: { id: workflowId },
          data: {
            timeline: [...filteredTimeline, imageData] as any,
          },
        })
        
        revalidatePath('/admin/trading/ventes')
        revalidatePath(`/admin/trading/ventes/${workflow.saleId}`)
        revalidatePath(`/admin/trading/ventes/${workflow.saleId}/workflow`)
      }
    }

    return { success: true, url: blob.url }
  } catch (error: any) {
    console.error('Error uploading workflow image:', error)
    return { success: false, error: error.message || "Erreur lors de l'upload de l'image" }
  }
}

export async function deleteWorkflowImage(workflowId: string) {
  try {
    const user = await getSessionUser()
    const workflow = await prisma.saleWorkflow.findUnique({
      where: { id: workflowId },
      include: { sale: true },
    })
    
    if (!workflow) {
      return { success: false, error: "Workflow introuvable" }
    }

    await assertPermission(
      user.id,
      `${workflow.sale.businessUnit.toLowerCase()}:ventes:update`
    )

    // Supprimer l'image du blob storage si elle existe
    const timeline = (workflow.timeline as any) || []
    const imageEntry = Array.isArray(timeline)
      ? timeline.find((entry: any) => entry.type === 'IMAGE_UPLOAD' && entry.image)
      : null
    
    if (imageEntry && imageEntry.image && imageEntry.image.includes('blob.vercel-storage.com')) {
      try {
        await deleteFromBlob(imageEntry.image)
        console.log(`✓ Image supprimée du blob storage: ${imageEntry.image}`)
      } catch (deleteError: any) {
        console.warn(`⚠️  Erreur lors de la suppression de l'image:`, deleteError.message)
        return { success: false, error: deleteError.message || "Erreur lors de la suppression de l'image" }
      }
    }

    // Mettre à jour le workflow pour supprimer l'URL de l'image
    const updatedTimeline = Array.isArray(timeline)
      ? timeline.filter((entry: any) => entry.type !== 'IMAGE_UPLOAD')
      : []
    await prisma.saleWorkflow.update({
      where: { id: workflowId },
      data: {
        timeline: updatedTimeline as any,
      },
    })

    revalidatePath('/admin/trading/ventes')
    revalidatePath(`/admin/trading/ventes/${workflow.saleId}`)
    revalidatePath(`/admin/trading/ventes/${workflow.saleId}/workflow`)
    return { success: true }
  } catch (error: any) {
    console.error('Error deleting workflow image:', error)
    return { success: false, error: error.message || "Erreur lors de la suppression de l'image" }
  }
}
