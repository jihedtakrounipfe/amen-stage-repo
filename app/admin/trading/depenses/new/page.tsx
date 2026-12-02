import { createExpense } from "@/app/actions/expense"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit, ExpenseCategory } from "@prisma/client"
import { redirect } from "next/navigation"
import { ExpenseForm } from "./ExpenseForm"

export default async function NewExpensePage() {
  await requirePermission("trading:expenses:create")

  const partners = await prisma.businessPartner.findMany({
    where: { businessUnit: BusinessUnit.TRADING, isActive: true },
    select: { id: true, name: true, type: true },
    orderBy: { name: "asc" },
  })

  const sales = await prisma.sale.findMany({
    where: { businessUnit: BusinessUnit.TRADING },
    select: { 
      id: true, 
      saleNumber: true,
      client: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  })

  const dossiers = await prisma.dossier.findMany({
    where: { businessUnit: BusinessUnit.AMEN },
    select: { id: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  })

  async function create(formData: FormData): Promise<void> {
    "use server"
    const category = String(formData.get("category") || "") as ExpenseCategory
    const amount = parseFloat(String(formData.get("amount") || "0"))
    const currency = String(formData.get("currency") || "USD")
    const expenseDate = new Date(String(formData.get("expenseDate") || new Date()))
    const description = String(formData.get("description") || "").trim()
    const supplierId = formData.get("supplierId") ? String(formData.get("supplierId")) : undefined
    const saleId = formData.get("saleId") ? String(formData.get("saleId")) : undefined
    const dossierId = formData.get("dossierId") ? String(formData.get("dossierId")) : undefined
    const notes = String(formData.get("notes") || "").trim() || undefined
    const receiptFile = formData.get("receiptFile") as File | null

    if (!category || !description || amount <= 0) {
      redirect("/admin/trading/depenses?error=" + encodeURIComponent("Veuillez remplir tous les champs requis"))
      return
    }

    // Validation du fichier si fourni
    if (receiptFile && receiptFile.size > 0) {
      const maxSize = 10 * 1024 * 1024 // 10 MB
      if (receiptFile.size > maxSize) {
        redirect("/admin/trading/depenses?error=" + encodeURIComponent("Le fichier est trop volumineux (max 10 MB)"))
        return
      }

      const allowedTypes = [
        "application/pdf",
        "image/jpeg",
        "image/jpg",
        "image/png",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ]
      if (!allowedTypes.includes(receiptFile.type)) {
        redirect("/admin/trading/depenses?error=" + encodeURIComponent("Type de fichier non autorisé. Formats acceptés : PDF, JPG, PNG, DOC, DOCX"))
        return
      }
    }

    const res = await createExpense({
      category,
      amount,
      currency,
      expenseDate,
      description,
      supplierId,
      saleId,
      dossierId,
      notes,
      receiptFile: receiptFile && receiptFile.size > 0 ? receiptFile : undefined,
      businessUnit: BusinessUnit.TRADING,
    })

    if (res.success) {
      redirect(`/admin/trading/depenses/${(res as any).expense.id}`)
      return
    }

    // En cas d'erreur, rediriger vers la liste avec un message d'erreur
    redirect("/admin/trading/depenses?error=" + encodeURIComponent(res.error || "Erreur inconnue"))
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
          Nouvelle dépense
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
          Enregistrer une nouvelle dépense
        </p>
      </div>

      <form action={create}>
        <ExpenseForm 
          partners={partners}
          sales={sales}
          dossiers={dossiers}
        />
      </form>
    </div>
  )
}
