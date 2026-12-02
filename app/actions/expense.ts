"use server"

import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { BusinessUnit, ExpenseCategory, ExpenseStatus } from "@prisma/client"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { uploadExpenseReceipt } from "@/lib/document-storage"

async function generateExpenseNumber(businessUnit: BusinessUnit): Promise<string> {
  const year = new Date().getFullYear()
  const prefix = businessUnit === "TRADING" ? "EXP-T" : "EXP-A"
  
  // Trouver le dernier numéro de l'année
  const lastExpense = await prisma.expense.findFirst({
    where: {
      businessUnit,
      number: {
        startsWith: `${prefix}-${year}-`,
      },
    },
    orderBy: {
      number: "desc",
    },
  })

  let sequence = 1
  if (lastExpense) {
    const match = lastExpense.number.match(/\d+$/)
    if (match) {
      sequence = parseInt(match[0]) + 1
    }
  }

  return `${prefix}-${year}-${sequence.toString().padStart(4, "0")}`
}

export async function createExpense(data: {
  category: ExpenseCategory
  amount: number
  currency?: string
  expenseDate: Date
  description: string
  supplierId?: string
  saleId?: string
  dossierId?: string
  notes?: string
  receiptFile?: File
  receiptUrl?: string // Conservé pour rétrocompatibilité
  businessUnit?: BusinessUnit
}) {
  try {
    const user = await getSessionUser()
    const bu = data.businessUnit ?? BusinessUnit.TRADING
    await assertPermission(user.id, `${bu.toLowerCase()}:expenses:create`)

    const number = await generateExpenseNumber(bu)

    // Si un fichier est fourni, l'uploader dans le Drive
    let receiptDocumentId: string | undefined
    let receiptUrl: string | undefined

    if (data.receiptFile) {
      try {
        const { document, url } = await uploadExpenseReceipt(
          data.receiptFile,
          data.expenseDate,
          number,
          { businessUnit: bu }
        )
        receiptDocumentId = document.id
        receiptUrl = url
      } catch (error: any) {
        console.error("Error uploading expense receipt:", error)
        // Ne pas bloquer la création de la dépense si l'upload échoue
        // On continue avec receiptUrl si fourni, sinon sans justificatif
      }
    } else if (data.receiptUrl) {
      // Rétrocompatibilité : si seulement receiptUrl est fourni, l'utiliser
      receiptUrl = data.receiptUrl
    }

    const expense = await prisma.expense.create({
      data: {
        businessUnit: bu,
        number,
        category: data.category,
        amount: data.amount,
        currency: data.currency ?? "USD",
        expenseDate: data.expenseDate,
        description: data.description,
        supplierId: data.supplierId,
        saleId: data.saleId,
        dossierId: data.dossierId,
        notes: data.notes,
        receiptUrl,
        receiptDocumentId,
        status: ExpenseStatus.PENDING,
      },
      include: {
        supplier: true,
        sale: { include: { client: { select: { id: true, name: true, email: true } } } },
        dossier: true,
        receiptDocument: true,
      },
    })

    revalidatePath("/admin/trading/depenses")
    revalidatePath("/admin/amen/depenses")

    return { success: true, expense }
  } catch (error: any) {
    console.error("Error creating expense:", error)
    return { error: error.message || "Erreur lors de la création de la dépense" }
  }
}

export async function updateExpense(
  expenseId: string,
  data: {
    category?: ExpenseCategory
    amount?: number
    currency?: string
    expenseDate?: Date
    description?: string
    supplierId?: string
    saleId?: string
    dossierId?: string
    notes?: string
    receiptFile?: File
    receiptUrl?: string // Conservé pour rétrocompatibilité
  }
) {
  try {
    const user = await getSessionUser()
    const expense = await prisma.expense.findUnique({ 
      where: { id: expenseId },
      include: { receiptDocument: true },
    })
    
    if (!expense) {
      return { error: "Dépense introuvable" }
    }

    await assertPermission(
      user.id,
      `${expense.businessUnit.toLowerCase()}:expenses:update`
    )

    // Si un nouveau fichier est fourni, remplacer l'ancien
    let receiptDocumentId: string | null | undefined = expense.receiptDocumentId
    let receiptUrl: string | undefined = expense.receiptUrl

    if (data.receiptFile) {
      try {
        // Supprimer l'ancien document AVANT d'uploader le nouveau
        if (expense.receiptDocumentId && expense.receiptDocument) {
          console.log(`🗑️  Suppression de l'ancien document: ${expense.receiptDocument.name} (${expense.receiptDocumentId})`)
          console.log(`   URL: ${expense.receiptDocument.url}`)
          
          try {
            const { deleteFromBlob } = await import("@/lib/vercel-blob")
            
            // Supprimer le fichier Blob d'abord
            const deleteResult = await deleteFromBlob(expense.receiptDocument.url)
            if (!deleteResult.success) {
              console.warn(`⚠️  La suppression du fichier Blob a retourné success: false`)
            } else {
              console.log(`✓ Fichier Blob supprimé avec succès`)
            }
            
            // Attendre un peu pour que la suppression soit propagée
            await new Promise(resolve => setTimeout(resolve, 500))
            
            // Supprimer l'entrée Document de la BDD
            try {
              await prisma.document.delete({
                where: { id: expense.receiptDocumentId },
              })
              console.log(`✓ Entrée Document supprimée de la BDD: ${expense.receiptDocumentId}`)
            } catch (dbError: any) {
              console.error(`❌ Erreur lors de la suppression de l'entrée BDD:`, dbError.message)
              // Si la suppression BDD échoue mais que le fichier Blob est supprimé,
              // on continue quand même pour éviter d'avoir un fichier orphelin référencé
            }
            
            // Réinitialiser receiptDocumentId pour éviter les conflits
            receiptDocumentId = null
          } catch (error: any) {
            console.error(`❌ Erreur lors de la suppression de l'ancien document:`, error.message)
            console.error(`   Stack:`, error.stack)
            // Continuer quand même pour uploader le nouveau fichier
            // L'ancien fichier restera dans Blob Storage mais ne sera plus référencé
            console.warn(`⚠️  Continuation malgré l'erreur de suppression - l'ancien fichier peut persister dans Blob Storage`)
          }
        }

        const expenseDate = data.expenseDate ?? expense.expenseDate
        const { document, url } = await uploadExpenseReceipt(
          data.receiptFile,
          expenseDate,
          expense.number,
          {
            businessUnit: expense.businessUnit,
          }
        )
        receiptDocumentId = document.id
        receiptUrl = url
        console.log(`✓ Nouveau document créé: ${document.id}`)
      } catch (error: any) {
        console.error("Error uploading expense receipt:", error)
        // Ne pas bloquer la mise à jour si l'upload échoue
      }
    } else if (data.receiptUrl !== undefined) {
      // Si receiptUrl est explicitement défini (même vide), l'utiliser
      receiptUrl = data.receiptUrl || undefined
      // Si receiptUrl est supprimé, supprimer aussi le document
      if (!receiptUrl && expense.receiptDocumentId && expense.receiptDocument) {
        try {
          const { deleteFromBlob } = await import("@/lib/vercel-blob")
          await deleteFromBlob(expense.receiptDocument.url)
          await prisma.document.delete({
            where: { id: expense.receiptDocumentId },
          })
          receiptDocumentId = null
        } catch (error: any) {
          console.error(`❌ Erreur lors de la suppression du document:`, error.message)
        }
      }
    }

    const updatedExpense = await prisma.expense.update({
      where: { id: expenseId },
      data: {
        ...(data.category !== undefined && { category: data.category }),
        ...(data.amount !== undefined && { amount: data.amount }),
        ...(data.currency !== undefined && { currency: data.currency }),
        ...(data.expenseDate !== undefined && { expenseDate: data.expenseDate }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.supplierId !== undefined && { supplierId: data.supplierId }),
        ...(data.saleId !== undefined && { saleId: data.saleId }),
        ...(data.dossierId !== undefined && { dossierId: data.dossierId }),
        ...(data.notes !== undefined && { notes: data.notes }),
        ...(receiptUrl !== undefined && { receiptUrl }),
        ...(receiptDocumentId !== undefined && { receiptDocumentId }),
      },
      include: {
        supplier: true,
        sale: { include: { client: { select: { id: true, name: true, email: true } } } },
        dossier: true,
        receiptDocument: true,
      },
    })

    revalidatePath("/admin/trading/depenses")
    revalidatePath("/admin/amen/depenses")
    revalidatePath(`/admin/trading/depenses/${expenseId}`)
    revalidatePath(`/admin/amen/depenses/${expenseId}`)

    return { success: true, expense: updatedExpense }
  } catch (error: any) {
    console.error("Error updating expense:", error)
    return { error: error.message || "Erreur lors de la mise à jour de la dépense" }
  }
}

export async function updateExpenseStatus(
  expenseId: string,
  status: ExpenseStatus,
  paidDate?: Date
) {
  try {
    const user = await getSessionUser()
    const expense = await prisma.expense.findUnique({ where: { id: expenseId } })
    
    if (!expense) {
      return { error: "Dépense introuvable" }
    }

    await assertPermission(
      user.id,
      `${expense.businessUnit.toLowerCase()}:expenses:update`
    )

    const updatedExpense = await prisma.expense.update({
      where: { id: expenseId },
      data: {
        status,
        paidDate: status === ExpenseStatus.PAID ? (paidDate ?? new Date()) : null,
      },
      include: {
        supplier: true,
        sale: { include: { client: { select: { id: true, name: true, email: true } } } },
        dossier: true,
      },
    })

    revalidatePath("/admin/trading/depenses")
    revalidatePath("/admin/amen/depenses")
    revalidatePath(`/admin/trading/depenses/${expenseId}`)
    revalidatePath(`/admin/amen/depenses/${expenseId}`)

    return { success: true, expense: updatedExpense }
  } catch (error: any) {
    console.error("Error updating expense status:", error)
    return { error: error.message || "Erreur lors de la mise à jour du statut" }
  }
}

export async function deleteExpense(expenseId: string) {
  try {
    const user = await getSessionUser()
    const expense = await prisma.expense.findUnique({ 
      where: { id: expenseId },
      include: { receiptDocument: true },
    })
    
    if (!expense) {
      return { error: "Dépense introuvable" }
    }

    await assertPermission(
      user.id,
      `${expense.businessUnit.toLowerCase()}:expenses:delete`
    )

    // Supprimer systématiquement le justificatif associé (BDD + Blob Storage)
    if (expense.receiptDocumentId && expense.receiptDocument) {
      console.log(`🗑️  Suppression du justificatif associé à la dépense ${expense.number}`)
      console.log(`   Document ID: ${expense.receiptDocumentId}`)
      console.log(`   Nom: ${expense.receiptDocument.name}`)
      console.log(`   URL: ${expense.receiptDocument.url}`)
      
      try {
        const { deleteFromBlob } = await import("@/lib/vercel-blob")
        
        // 1. Supprimer le fichier Blob Storage
        const deleteResult = await deleteFromBlob(expense.receiptDocument.url)
        if (!deleteResult.success) {
          console.error(`❌ Échec de la suppression du fichier Blob pour le document ${expense.receiptDocumentId}`)
          // Continuer quand même pour supprimer l'entrée BDD
        } else {
          console.log(`✓ Fichier Blob supprimé avec succès`)
        }
        
        // Attendre un peu pour que la suppression soit propagée
        await new Promise(resolve => setTimeout(resolve, 500))
        
        // 2. Supprimer l'entrée Document de la BDD
        try {
          await prisma.document.delete({
            where: { id: expense.receiptDocumentId },
          })
          console.log(`✓ Entrée Document supprimée de la BDD: ${expense.receiptDocumentId}`)
        } catch (dbError: any) {
          console.error(`❌ Erreur lors de la suppression de l'entrée Document de la BDD:`, dbError.message)
          // Si la suppression BDD échoue, on continue quand même pour supprimer la dépense
          // mais on log l'erreur pour investigation
        }
      } catch (error: any) {
        console.error(`❌ Erreur lors de la suppression du justificatif:`, error.message)
        console.error(`   Stack:`, error.stack)
        // Continuer la suppression de la dépense même si le document échoue
        // mais on log l'erreur de manière visible
      }
    } else if (expense.receiptUrl && !expense.receiptDocumentId) {
      // Cas de rétrocompatibilité : il y a un receiptUrl mais pas de receiptDocument
      // On essaie de supprimer le fichier Blob si possible
      console.log(`🗑️  Tentative de suppression du justificatif (URL uniquement): ${expense.receiptUrl}`)
      try {
        const { deleteFromBlob } = await import("@/lib/vercel-blob")
        await deleteFromBlob(expense.receiptUrl)
        console.log(`✓ Fichier Blob supprimé (rétrocompatibilité)`)
      } catch (error: any) {
        console.warn(`⚠️  Impossible de supprimer le fichier Blob (URL uniquement):`, error.message)
        // Continuer quand même
      }
    }

    // Supprimer la dépense de la BDD
    await prisma.expense.delete({
      where: { id: expenseId },
    })
    console.log(`✓ Dépense ${expense.number} supprimée de la BDD`)

    revalidatePath("/admin/trading/depenses")
    revalidatePath("/admin/amen/depenses")

    return { success: true }
  } catch (error: any) {
    console.error("Error deleting expense:", error)
    return { error: error.message || "Erreur lors de la suppression de la dépense" }
  }
}

export async function getExpenses(filters?: {
  businessUnit?: BusinessUnit
  category?: ExpenseCategory
  status?: ExpenseStatus
  startDate?: Date
  endDate?: Date
}) {
  try {
    const user = await getSessionUser()
    const bu = filters?.businessUnit ?? BusinessUnit.TRADING
    
    await assertPermission(user.id, `${bu.toLowerCase()}:expenses:read`)

    const expenses = await prisma.expense.findMany({
      where: {
        businessUnit: bu,
        ...(filters?.category && { category: filters.category }),
        ...(filters?.status && { status: filters.status }),
        ...(filters?.startDate || filters?.endDate
          ? {
              expenseDate: {
                ...(filters.startDate && { gte: filters.startDate }),
                ...(filters.endDate && { lte: filters.endDate }),
              },
            }
          : {}),
      },
      include: {
        supplier: true,
        sale: { 
          include: { 
            client: { select: { id: true, name: true, email: true } },
            vehicle: { select: { id: true, brand: true, model: true, year: true } },
          } 
        },
        dossier: true,
        receiptDocument: true,
      },
      orderBy: { expenseDate: "desc" },
    })

    return { success: true, expenses }
  } catch (error: any) {
    console.error("Error fetching expenses:", error)
    return { error: error.message || "Erreur lors de la récupération des dépenses", expenses: [] }
  }
}

export async function deleteExpenseReceipt(expenseId: string) {
  try {
    const user = await getSessionUser()
    const expense = await prisma.expense.findUnique({ 
      where: { id: expenseId },
      include: { receiptDocument: true },
    })
    
    if (!expense) {
      return { error: "Dépense introuvable" }
    }

    await assertPermission(
      user.id,
      `${expense.businessUnit.toLowerCase()}:expenses:update`
    )

    // Vérifier qu'il y a un justificatif à supprimer
    if (!expense.receiptDocumentId && !expense.receiptUrl) {
      return { error: "Aucun justificatif à supprimer" }
    }

    // Supprimer le justificatif (BDD + Blob Storage)
    if (expense.receiptDocumentId && expense.receiptDocument) {
      console.log(`🗑️  Suppression du justificatif de la dépense ${expense.number}`)
      console.log(`   Document ID: ${expense.receiptDocumentId}`)
      console.log(`   Nom: ${expense.receiptDocument.name}`)
      console.log(`   URL: ${expense.receiptDocument.url}`)
      
      try {
        const { deleteFromBlob } = await import("@/lib/vercel-blob")
        
        // 1. Supprimer le fichier Blob Storage
        const deleteResult = await deleteFromBlob(expense.receiptDocument.url)
        if (!deleteResult.success) {
          console.error(`❌ Échec de la suppression du fichier Blob pour le document ${expense.receiptDocumentId}`)
        } else {
          console.log(`✓ Fichier Blob supprimé avec succès`)
        }
        
        // Attendre un peu pour que la suppression soit propagée
        await new Promise(resolve => setTimeout(resolve, 500))
        
        // 2. Supprimer l'entrée Document de la BDD
        try {
          await prisma.document.delete({
            where: { id: expense.receiptDocumentId },
          })
          console.log(`✓ Entrée Document supprimée de la BDD: ${expense.receiptDocumentId}`)
        } catch (dbError: any) {
          console.error(`❌ Erreur lors de la suppression de l'entrée Document de la BDD:`, dbError.message)
          throw dbError
        }
      } catch (error: any) {
        console.error(`❌ Erreur lors de la suppression du justificatif:`, error.message)
        throw error
      }
    } else if (expense.receiptUrl && !expense.receiptDocumentId) {
      // Cas de rétrocompatibilité : il y a un receiptUrl mais pas de receiptDocument
      console.log(`🗑️  Tentative de suppression du justificatif (URL uniquement): ${expense.receiptUrl}`)
      try {
        const { deleteFromBlob } = await import("@/lib/vercel-blob")
        await deleteFromBlob(expense.receiptUrl)
        console.log(`✓ Fichier Blob supprimé (rétrocompatibilité)`)
      } catch (error: any) {
        console.warn(`⚠️  Impossible de supprimer le fichier Blob (URL uniquement):`, error.message)
        // Continuer quand même pour supprimer l'URL de la dépense
      }
    }

    // Mettre à jour la dépense pour supprimer les références au justificatif
    await prisma.expense.update({
      where: { id: expenseId },
      data: {
        receiptDocumentId: null,
        receiptUrl: null,
      },
    })
    console.log(`✓ Références au justificatif supprimées de la dépense ${expense.number}`)

    revalidatePath("/admin/trading/depenses")
    revalidatePath("/admin/amen/depenses")
    revalidatePath(`/admin/trading/depenses/${expenseId}`)
    revalidatePath(`/admin/amen/depenses/${expenseId}`)

    return { success: true }
  } catch (error: any) {
    console.error("Error deleting expense receipt:", error)
    return { error: error.message || "Erreur lors de la suppression du justificatif" }
  }
}

export async function getExpenseById(expenseId: string) {
  try {
    const user = await getSessionUser()
    const expense = await prisma.expense.findUnique({
      where: { id: expenseId },
      include: {
        supplier: true,
        sale: { 
          include: { 
            client: { select: { id: true, name: true, email: true } },
            vehicle: { select: { id: true, brand: true, model: true, year: true } },
          } 
        },
        dossier: true,
        receiptDocument: true,
      },
    })

    if (!expense) {
      return { error: "Dépense introuvable" }
    }

    await assertPermission(
      user.id,
      `${expense.businessUnit.toLowerCase()}:expenses:read`
    )

    return { success: true, expense }
  } catch (error: any) {
    console.error("Error fetching expense:", error)
    return { error: error.message || "Erreur lors de la récupération de la dépense" }
  }
}
