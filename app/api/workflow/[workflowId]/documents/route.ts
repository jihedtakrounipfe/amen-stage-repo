import { NextRequest, NextResponse } from "next/server"
import { addWorkflowDocument } from "@/app/actions/sale-workflow"
import { getSessionUser } from "@/lib/rbac"
import { WorkflowStep } from "@/lib/prisma-enums"
import { getDefaultDocumentTypeForStep, generateDocumentName } from "@/lib/workflow-document-mapper"
import { prisma } from "@/lib/prisma"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ workflowId: string }> }
) {
  try {
    const user = await getSessionUser()
    if (!user) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 })
    }

    const { workflowId } = await params
    const formData = await request.formData()

    const file = formData.get("file") as File
    const step = formData.get("step") as WorkflowStep | string
    const saleNumber = formData.get("saleNumber") as string | null

    if (!file || !step) {
      return NextResponse.json({ error: "Données manquantes" }, { status: 400 })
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
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    return NextResponse.json({ success: true, document: result.document })
  } catch (error: any) {
    console.error("Error uploading workflow document:", error)
    return NextResponse.json({ error: "Erreur lors de l'upload" }, { status: 500 })
  }
}


