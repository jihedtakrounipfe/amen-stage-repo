import { NextRequest, NextResponse } from "next/server"
import { addWorkflowDocument } from "@/app/actions/sale-workflow"
import { WorkflowStep } from "@/lib/prisma-enums"
import { getDefaultDocumentTypeForStep, generateDocumentName } from "@/lib/workflow-document-mapper"
import { prisma } from "@/lib/prisma"
import { requireStaffApi } from "@/lib/api-authz-server"
import { rejectUnsafeUpload } from "@/lib/document-file-policy"
import { safeErrorMessage } from "@/lib/api-authz-input"

const STEPS = new Set<string>(Object.values(WorkflowStep))

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ workflowId: string }> }
) {
  try {
    const gate = await requireStaffApi()
    if ("response" in gate) return gate.response

    const { workflowId } = await params
    const formData = await request.formData().catch(() => null)
    if (!formData) {
      return NextResponse.json({ error: "Données manquantes" }, { status: 400 })
    }

    const file = formData.get("file")
    const step = formData.get("step")
    const saleNumberField = formData.get("saleNumber")
    const saleNumber = typeof saleNumberField === "string" && saleNumberField.trim() ? saleNumberField.trim().slice(0, 64) : null

    if (!(file instanceof File) || file.size === 0 || typeof step !== "string" || !STEPS.has(step)) {
      return NextResponse.json({ error: "Données manquantes" }, { status: 400 })
    }

    const unsafe = await rejectUnsafeUpload(file)
    if (unsafe) {
      return NextResponse.json({ error: unsafe }, { status: 400 })
    }

    // Récupérer le numéro de vente si non fourni
    let finalSaleNumber = saleNumber
    if (!finalSaleNumber) {
      const workflow = await prisma.saleWorkflow.findUnique({
        where: { id: workflowId },
        include: { sale: { select: { saleNumber: true } } },
      })
      finalSaleNumber = workflow?.sale.saleNumber || null
    }

    // Déterminer automatiquement le type de document et le nom
    const documentType = getDefaultDocumentTypeForStep(step)
    const name = generateDocumentName(step, file.name, finalSaleNumber || undefined)

    const result = await addWorkflowDocument(workflowId, {
      step: step as WorkflowStep,
      documentType,
      file,
      name,
    })

    if (result.error) {
      const forbidden = result.error === "FORBIDDEN"
      return NextResponse.json(
        { error: forbidden ? "Accès refusé" : safeErrorMessage(new Error(result.error), "Erreur lors de l'upload") },
        { status: forbidden ? 403 : 400 }
      )
    }

    return NextResponse.json({ success: true, document: result.document })
  } catch (error: any) {
    console.error("Error uploading workflow document:", error)
    return NextResponse.json({ error: "Erreur lors de l'upload" }, { status: 500 })
  }
}
