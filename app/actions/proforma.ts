"use server"

import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { BusinessUnit, SaleType } from "@prisma/client"
import { getSessionUser, assertPermission } from "@/lib/rbac"

async function generateProformaNumber(businessUnit: BusinessUnit): Promise<string> {
  const year = new Date().getFullYear()
  const prefix = "PRO"
  
  const lastProforma = await prisma.proforma.findFirst({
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
  if (lastProforma) {
    const lastSequence = parseInt(lastProforma.number.split("-").pop() || "0")
    sequence = lastSequence + 1
  }

  return `${prefix}-${year}-${sequence.toString().padStart(3, "0")}`
}

export async function createProforma(data: {
  clientId: string
  partnerId?: string
  dossierId?: string
  vehicleId?: string
  amount: number
  currency?: string
  issueDate: Date
  taxRate?: number
  items: any[]
  notes?: string
  saleType?: SaleType
  businessUnit?: BusinessUnit
  // Nouveaux champs d'export
  incoterm?: string
  loadingPort?: string
  dischargePort?: string
  destinationCountry?: string
  transportMode?: string
  blNumber?: string
  blDate?: string
  carrierName?: string
  containerNumber?: string
  expectedShipmentDate?: string
  expectedArrivalDate?: string
  // Références
  proformaInvoiceNumber?: string
  purchaseOrderNumber?: string
  exportDeclarationNumber?: string
  originCertificateNumber?: string
  conformityCertificateNumber?: string
  exportLicenseNumber?: string
  letterOfCreditNumber?: string
  // Données exportateur/importateur/bancaires
  exportData?: any
  importerData?: any
  bankingInfo?: any
  // Assurance
  insuranceValue?: number
  insuranceType?: string
  // Langue
  proformaLanguage?: string
  // Conditions de paiement
  paymentTerms?: string
}) {
  try {
    const user = await getSessionUser()
    const bu = data.businessUnit ?? BusinessUnit.TRADING
    await assertPermission(user.id, `${bu.toLowerCase()}:facturation:create`)

    const taxRate = data.taxRate ?? 0
    const taxAmount = data.amount * (taxRate / 100)
    const totalAmount = data.amount + taxAmount

    const number = await generateProformaNumber(bu)

    // Stocker les données supplémentaires dans un objet exportData dans items
    // Pour l'instant, on stocke tout dans items avec une structure enrichie
    const enrichedItems = data.items.map((item) => ({
      ...item,
      // Les données d'export sont déjà dans chaque item si nécessaire
    }))

    // Créer un objet pour stocker toutes les données d'export supplémentaires
    const exportData = {
      incoterm: data.incoterm,
      loadingPort: data.loadingPort,
      dischargePort: data.dischargePort,
      destinationCountry: data.destinationCountry,
      transportMode: data.transportMode,
      blNumber: data.blNumber,
      blDate: data.blDate,
      carrierName: data.carrierName,
      containerNumber: data.containerNumber,
      expectedShipmentDate: data.expectedShipmentDate,
      expectedArrivalDate: data.expectedArrivalDate,
      proformaInvoiceNumber: data.proformaInvoiceNumber,
      purchaseOrderNumber: data.purchaseOrderNumber,
      exportDeclarationNumber: data.exportDeclarationNumber,
      originCertificateNumber: data.originCertificateNumber,
      conformityCertificateNumber: data.conformityCertificateNumber,
      exportLicenseNumber: data.exportLicenseNumber,
      letterOfCreditNumber: data.letterOfCreditNumber,
      exporterData: data.exportData,
      importerData: data.importerData,
      bankingInfo: data.bankingInfo,
      insuranceValue: data.insuranceValue,
      insuranceType: data.insuranceType,
      proformaLanguage: data.proformaLanguage || "en",
      paymentTerms: data.paymentTerms,
    }

    // Stocker exportData dans items comme métadonnées (on peut aussi créer un champ séparé plus tard)
    const itemsWithMetadata = {
      items: enrichedItems,
      exportData: exportData,
    }

    const proforma = await prisma.proforma.create({
      data: {
        businessUnit: bu,
        number,
        clientId: data.clientId,
        partnerId: data.partnerId,
        dossierId: data.dossierId,
        vehicleId: data.vehicleId,
        amount: data.amount,
        currency: data.currency ?? "USD",
        issueDate: data.issueDate,
        taxRate,
        taxAmount,
        totalAmount,
        items: itemsWithMetadata as any, // Stocker items + exportData dans le champ JSON items
        notes: data.notes,
        saleType: data.saleType,
      },
    })

    revalidatePath(`/admin/${bu.toLowerCase()}/facturation`)
    return { success: true, proforma }
  } catch (error: any) {
    console.error("Error creating proforma:", error)
    return { error: error.message || "Erreur lors de la création du proforma" }
  }
}

export async function updateProforma(
  id: string,
  data: {
    clientId?: string
    partnerId?: string
    amount?: number
    currency?: string
    issueDate?: Date
    taxRate?: number
    items?: any[]
    notes?: string
    saleType?: SaleType
  }
) {
  try {
    const user = await getSessionUser()
    const proforma = await prisma.proforma.findUnique({ where: { id } })
    if (!proforma) {
      return { error: "Proforma introuvable" }
    }

    await assertPermission(
      user.id,
      `${proforma.businessUnit.toLowerCase()}:facturation:update`
    )

    const taxRate = data.taxRate ?? proforma.taxRate ?? 0
    const amount = data.amount ?? proforma.amount
    const taxAmount = amount * (taxRate / 100)
    const totalAmount = amount + taxAmount

    const updated = await prisma.proforma.update({
      where: { id },
      data: {
        ...data,
        taxAmount,
        totalAmount,
      },
    })

    revalidatePath(`/admin/${proforma.businessUnit.toLowerCase()}/facturation`)
    return { success: true, proforma: updated }
  } catch (error: any) {
    console.error("Error updating proforma:", error)
    return { error: error.message || "Erreur lors de la mise à jour du proforma" }
  }
}

export async function deleteProforma(id: string) {
  try {
    const user = await getSessionUser()
    const proforma = await prisma.proforma.findUnique({ where: { id } })
    if (!proforma) {
      return { error: "Proforma introuvable" }
    }

    await assertPermission(
      user.id,
      `${proforma.businessUnit.toLowerCase()}:facturation:delete`
    )

    await prisma.proforma.delete({ where: { id } })
    revalidatePath(`/admin/${proforma.businessUnit.toLowerCase()}/facturation`)
    return { success: true }
  } catch (error: any) {
    console.error("Error deleting proforma:", error)
    return { error: error.message || "Erreur lors de la suppression du proforma" }
  }
}


