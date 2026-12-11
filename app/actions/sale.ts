"use server"

import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { BusinessUnit, SaleType } from "@prisma/client"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { uploadToBlob, deleteFromBlob } from "@/lib/vercel-blob"
import { checkMediaFile } from "@/lib/document-file-policy"

async function generateSaleNumber(businessUnit: BusinessUnit): Promise<string> {
  const year = new Date().getFullYear()
  const prefix = "SALE"
  
  const lastSale = await prisma.sale.findFirst({
    where: {
      businessUnit,
      saleNumber: {
        startsWith: `${prefix}-${year}-`,
      },
    },
    orderBy: {
      saleNumber: "desc",
    },
  })

  let sequence = 1
  if (lastSale) {
    const lastSequence = parseInt(lastSale.saleNumber.split("-").pop() || "0")
    sequence = lastSequence + 1
  }

  return `${prefix}-${year}-${sequence.toString().padStart(3, "0")}`
}

export async function createSale(data: {
  clientId: string
  vehicleId?: string
  productId?: string
  saleType: SaleType
  amount: number
  currency?: string
  saleDate: Date
  deliveryDate?: Date
  orderId?: string
  invoiceId?: string
  quoteId?: string
  partnerId?: string
  dossierId?: string
  notes?: string
  businessUnit?: BusinessUnit
}) {
  try {
    const user = await getSessionUser()
    const bu = data.businessUnit ?? BusinessUnit.TRADING
    await assertPermission(user.id, `${bu.toLowerCase()}:ventes:create`)

    // Vérifier qu'au moins vehicleId ou productId est fourni
    if (!data.vehicleId && !data.productId) {
      return { error: "Véhicule ou produit requis" }
    }

    const saleNumber = await generateSaleNumber(bu)

    const sale = await prisma.sale.create({
      data: {
        businessUnit: bu,
        saleNumber,
        saleType: data.saleType,
        status: "PENDING",
        clientId: data.clientId,
        vehicleId: data.vehicleId,
        productId: data.productId,
        amount: data.amount,
        currency: data.currency ?? "USD",
        saleDate: data.saleDate,
        deliveryDate: data.deliveryDate,
        orderId: data.orderId,
        invoiceId: data.invoiceId,
        quoteId: data.quoteId,
        partnerId: data.partnerId,
        dossierId: data.dossierId,
        notes: data.notes,
      },
    })

    // Créer automatiquement le workflow pour la vente
    const { createSaleWorkflow } = await import("./sale-workflow")
    await createSaleWorkflow({
      saleId: sale.id,
      businessUnit: bu,
    })

    revalidatePath(`/admin/${bu.toLowerCase()}/ventes`)
    return { success: true, sale }
  } catch (error: any) {
    console.error("Error creating sale:", error)
    return { error: error.message || "Erreur lors de la création de la vente" }
  }
}

export async function updateSale(
  id: string,
  data: {
    status?: string
    amount?: number
    currency?: string
    saleDate?: Date
    deliveryDate?: Date
    orderId?: string | null
    invoiceId?: string
    quoteId?: string
    notes?: string
  }
) {
  try {
    const user = await getSessionUser()
    const sale = await prisma.sale.findUnique({ where: { id } })
    if (!sale) {
      return { error: "Vente introuvable" }
    }

    await assertPermission(
      user.id,
      `${sale.businessUnit.toLowerCase()}:ventes:update`
    )

    const updateData: any = { ...data }
    if (data.orderId === null) {
      updateData.orderId = null
    }

    const updated = await prisma.sale.update({
      where: { id },
      data: updateData,
    })

    revalidatePath(`/admin/${sale.businessUnit.toLowerCase()}/ventes`)
    return { success: true, sale: updated }
  } catch (error: any) {
    console.error("Error updating sale:", error)
    return { error: error.message || "Erreur lors de la mise à jour de la vente" }
  }
}

export async function deleteSale(id: string) {
  try {
    const user = await getSessionUser()
    const sale = await prisma.sale.findUnique({ where: { id } })
    if (!sale) {
      return { error: "Vente introuvable" }
    }

    await assertPermission(
      user.id,
      `${sale.businessUnit.toLowerCase()}:ventes:delete`
    )

    // Supprimer l'image si elle existe
    const imageData = sale.dubaiComplianceData as any
    if (imageData && imageData.image && imageData.image.includes('blob.vercel-storage.com')) {
      try {
        await deleteFromBlob(imageData.image)
        console.log(`✓ Image supprimée du blob storage: ${imageData.image}`)
      } catch (deleteError: any) {
        console.warn(`⚠️  Erreur lors de la suppression de l'image:`, deleteError.message)
      }
    }

    await prisma.sale.delete({ where: { id } })
    revalidatePath(`/admin/${sale.businessUnit.toLowerCase()}/ventes`)
    return { success: true }
  } catch (error: any) {
    console.error("Error deleting sale:", error)
    return { error: error.message || "Erreur lors de la suppression de la vente" }
  }
}

export async function uploadSaleImage(formData: FormData) {
  try {
    const user = await getSessionUser()
    const file = formData.get("file") as File
    const saleId = formData.get("saleId") as string | null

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
    if (saleId) {
      const sale = await prisma.sale.findUnique({ where: { id: saleId } })
      if (sale) {
        businessUnit = sale.businessUnit
      }
    }

    await assertPermission(
      user.id,
      `${businessUnit.toLowerCase()}:ventes:update`
    )

    // Si on met à jour une vente existante, supprimer l'ancienne image
    if (saleId) {
      const existingSale = await prisma.sale.findUnique({ where: { id: saleId } })
      if (existingSale?.dubaiComplianceData) {
        const imageData = existingSale.dubaiComplianceData as any
        if (imageData && imageData.image && imageData.image.includes('blob.vercel-storage.com')) {
          try {
            await deleteFromBlob(imageData.image)
            console.log(`✓ Ancienne image supprimée du blob storage: ${imageData.image}`)
          } catch (deleteError: any) {
            console.warn(`⚠️  Erreur lors de la suppression de l'ancienne image:`, deleteError.message)
            // Continuer même si la suppression échoue
          }
        }
      }
    }

    // Générer un nom de fichier unique basé sur le timestamp et le nom original
    const timestamp = Date.now()
    const fileName = `sale-${timestamp}.${media.extension}`

    // Upload vers TRADING_ENT/sales/
    const blobPathPrefix = "TRADING_ENT/sales"
    const blob = await uploadToBlob(fileName, file, {
      access: "public",
      pathPrefix: blobPathPrefix,
      addRandomSuffix: true,
    })

    // Si on met à jour une vente existante, mettre à jour l'URL de l'image dans dubaiComplianceData
    if (saleId) {
      const existingSale = await prisma.sale.findUnique({ where: { id: saleId } })
      const currentData = (existingSale?.dubaiComplianceData as any) || {}
      
      await prisma.sale.update({
        where: { id: saleId },
        data: {
          dubaiComplianceData: {
            ...currentData,
            image: blob.url,
          } as any,
        },
      })
      revalidatePath('/admin/trading/ventes')
      revalidatePath(`/admin/trading/ventes/${saleId}`)
      revalidatePath(`/admin/trading/ventes/${saleId}/edit`)
    }

    return { success: true, url: blob.url }
  } catch (error: any) {
    console.error('Error uploading sale image:', error)
    return { success: false, error: error.message || "Erreur lors de l'upload de l'image" }
  }
}

export async function deleteSaleImage(saleId: string) {
  try {
    const user = await getSessionUser()
    const sale = await prisma.sale.findUnique({ where: { id: saleId } })
    
    if (!sale) {
      return { success: false, error: "Vente introuvable" }
    }

    await assertPermission(
      user.id,
      `${sale.businessUnit.toLowerCase()}:ventes:update`
    )

    // Supprimer l'image du blob storage si elle existe
    const imageData = sale.dubaiComplianceData as any
    if (imageData && imageData.image && imageData.image.includes('blob.vercel-storage.com')) {
      try {
        await deleteFromBlob(imageData.image)
        console.log(`✓ Image supprimée du blob storage: ${imageData.image}`)
      } catch (deleteError: any) {
        console.warn(`⚠️  Erreur lors de la suppression de l'image:`, deleteError.message)
        return { success: false, error: deleteError.message || "Erreur lors de la suppression de l'image" }
      }
    }

    // Mettre à jour la vente pour supprimer l'URL de l'image
    const currentData = imageData || {}
    const { image, ...restData } = currentData
    
    await prisma.sale.update({
      where: { id: saleId },
      data: {
        dubaiComplianceData: Object.keys(restData).length > 0 ? restData : undefined,
      },
    })

    revalidatePath('/admin/trading/ventes')
    revalidatePath(`/admin/trading/ventes/${saleId}`)
    revalidatePath(`/admin/trading/ventes/${saleId}/edit`)
    return { success: true }
  } catch (error: any) {
    console.error('Error deleting sale image:', error)
    return { success: false, error: error.message || "Erreur lors de la suppression de l'image" }
  }
}