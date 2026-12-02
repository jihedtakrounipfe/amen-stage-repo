"use server"

import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { BusinessUnit, InvoiceStatus, SaleType } from "@prisma/client"
import { getSessionUser, assertPermission } from "@/lib/rbac"

async function generateInvoiceNumber(businessUnit: BusinessUnit): Promise<string> {
  const year = new Date().getFullYear()
  const prefix = "INV"
  
  // Trouver le dernier numéro de l'année
  const lastInvoice = await prisma.invoice.findFirst({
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
  if (lastInvoice) {
    const lastSequence = parseInt(lastInvoice.number.split("-").pop() || "0")
    sequence = lastSequence + 1
  }

  return `${prefix}-${year}-${sequence.toString().padStart(3, "0")}`
}

export async function createInvoice(data: {
  clientId: string
  partnerId?: string
  dossierId?: string
  vehicleId?: string
  amount: number
  currency?: string
  issueDate: Date
  dueDate?: Date
  taxRate?: number
  items: any[]
  paymentTerms?: string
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
  invoiceLanguage?: string
}) {
  try {
    const user = await getSessionUser()
    const bu = data.businessUnit ?? BusinessUnit.TRADING
    await assertPermission(user.id, `${bu.toLowerCase()}:facturation:create`)

    // Calculer le montant total à partir des items
    const totalAmountExcludingTax = data.items.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0)
    const taxRate = data.taxRate ?? 0
    const taxAmount = totalAmountExcludingTax * (taxRate / 100)
    const totalAmount = totalAmountExcludingTax + taxAmount

    const number = await generateInvoiceNumber(bu)

    const invoice = await prisma.invoice.create({
      data: {
        businessUnit: bu,
        number,
        status: InvoiceStatus.DRAFT,
        clientId: data.clientId,
        partnerId: data.partnerId,
        dossierId: data.dossierId,
        vehicleId: data.vehicleId,
        amount: totalAmountExcludingTax,
        currency: data.currency ?? "USD",
        issueDate: data.issueDate,
        dueDate: data.dueDate,
        taxRate,
        taxAmount,
        totalAmount,
        items: data.items,
        paymentTerms: data.paymentTerms,
        notes: data.notes,
        saleType: data.saleType,
        // Nouveaux champs d'export
        incoterm: data.incoterm as any,
        loadingPort: data.loadingPort,
        dischargePort: data.dischargePort,
        destinationCountry: data.destinationCountry,
        transportMode: data.transportMode,
        blNumber: data.blNumber,
        blDate: data.blDate ? new Date(data.blDate) : undefined,
        carrierName: data.carrierName,
        containerNumber: data.containerNumber,
        expectedShipmentDate: data.expectedShipmentDate ? new Date(data.expectedShipmentDate) : undefined,
        expectedArrivalDate: data.expectedArrivalDate ? new Date(data.expectedArrivalDate) : undefined,
        // Références
        proformaInvoiceNumber: data.proformaInvoiceNumber,
        purchaseOrderNumber: data.purchaseOrderNumber,
        exportDeclarationNumber: data.exportDeclarationNumber,
        originCertificateNumber: data.originCertificateNumber,
        conformityCertificateNumber: data.conformityCertificateNumber,
        exportLicenseNumber: data.exportLicenseNumber,
        letterOfCreditNumber: data.letterOfCreditNumber,
        // Données exportateur/importateur/bancaires
        exportData: data.exportData,
        importerData: data.importerData,
        bankingInfo: data.bankingInfo,
        // Assurance
        insuranceValue: data.insuranceValue,
        // Langue
        invoiceLanguage: data.invoiceLanguage ?? "en",
      },
    })

    revalidatePath(`/admin/${bu.toLowerCase()}/facturation`)
    return { success: true, invoice }
  } catch (error: any) {
    console.error("Error creating invoice:", error)
    return { error: error.message || "Erreur lors de la création de la facture" }
  }
}

export async function updateInvoice(
  id: string,
  data: {
    clientId?: string
    partnerId?: string
    status?: InvoiceStatus
    amount?: number
    currency?: string
    issueDate?: Date
    dueDate?: Date
    taxRate?: number
    items?: any[]
    paymentTerms?: string
    notes?: string
    saleType?: SaleType
    invoiceLanguage?: string
    // Champs d'export
    incoterm?: string
    loadingPort?: string
    dischargePort?: string
    destinationCountry?: string
    transportMode?: string
    blNumber?: string
    blDate?: Date
    carrierName?: string
    containerNumber?: string
    expectedShipmentDate?: Date
    expectedArrivalDate?: Date
    proformaInvoiceNumber?: string
    purchaseOrderNumber?: string
    exportDeclarationNumber?: string
    originCertificateNumber?: string
    conformityCertificateNumber?: string
    exportLicenseNumber?: string
    letterOfCreditNumber?: string
    exportData?: any
    importerData?: any
    bankingInfo?: any
    insuranceValue?: number
    insuranceType?: string
  }
) {
  try {
    const user = await getSessionUser()
    const invoice = await prisma.invoice.findUnique({ where: { id } })
    if (!invoice) {
      return { error: "Facture introuvable" }
    }

    await assertPermission(
      user.id,
      `${invoice.businessUnit.toLowerCase()}:facturation:update`
    )

    const taxRate = data.taxRate ?? invoice.taxRate ?? 0
    const amount = data.amount ?? invoice.amount
    const taxAmount = amount * (taxRate / 100)
    const totalAmount = amount + taxAmount

    // Exclure clientId, partnerId et incoterm du spread car ils nécessitent un traitement spécifique
    const { clientId, partnerId, incoterm, ...updateData } = data

    const updated = await prisma.invoice.update({
      where: { id },
      data: {
        ...updateData,
        taxAmount,
        totalAmount,
        ...(clientId && { client: { connect: { id: clientId } } }),
        ...(partnerId && { partner: { connect: { id: partnerId } } }),
        ...(incoterm && { incoterm: incoterm as any }),
      },
    })

    revalidatePath(`/admin/${invoice.businessUnit.toLowerCase()}/facturation`)
    return { success: true, invoice: updated }
  } catch (error: any) {
    console.error("Error updating invoice:", error)
    return { error: error.message || "Erreur lors de la mise à jour de la facture" }
  }
}

export async function deleteInvoice(id: string) {
  try {
    const user = await getSessionUser()
    const invoice = await prisma.invoice.findUnique({ where: { id } })
    if (!invoice) {
      return { error: "Facture introuvable" }
    }

    await assertPermission(
      user.id,
      `${invoice.businessUnit.toLowerCase()}:facturation:delete`
    )

    await prisma.invoice.delete({ where: { id } })
    revalidatePath(`/admin/${invoice.businessUnit.toLowerCase()}/facturation`)
    return { success: true }
  } catch (error: any) {
    console.error("Error deleting invoice:", error)
    return { error: error.message || "Erreur lors de la suppression de la facture" }
  }
}


