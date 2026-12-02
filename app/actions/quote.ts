"use server"

import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { BusinessUnit, QuoteStatus, SaleType, InvoiceStatus } from "@prisma/client"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { createInvoice } from "./invoice"
import { createProforma } from "./proforma"

async function generateQuoteNumber(businessUnit: BusinessUnit): Promise<string> {
  const year = new Date().getFullYear()
  const prefix = "QUO"
  
  const lastQuote = await prisma.quote.findFirst({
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
  if (lastQuote) {
    const lastSequence = parseInt(lastQuote.number.split("-").pop() || "0")
    sequence = lastSequence + 1
  }

  return `${prefix}-${year}-${sequence.toString().padStart(3, "0")}`
}

export async function createQuote(data: {
  clientId: string
  partnerId?: string
  dossierId?: string
  vehicleId?: string
  amount: number
  currency?: string
  issueDate?: Date
  validUntil?: Date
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
  quoteLanguage?: string
}) {
  try {
    const user = await getSessionUser()
    const bu = data.businessUnit ?? BusinessUnit.TRADING
    await assertPermission(user.id, `${bu.toLowerCase()}:devis:create`)

    // Calculer le montant total à partir des items
    const totalAmountExcludingTax = data.items.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0)
    const taxRate = data.taxRate ?? 0
    const taxAmount = totalAmountExcludingTax * (taxRate / 100)
    const totalAmount = totalAmountExcludingTax + taxAmount

    const number = await generateQuoteNumber(bu)

    const quote = await prisma.quote.create({
      data: {
        businessUnit: bu,
        number,
        status: QuoteStatus.DRAFT,
        clientId: data.clientId,
        partnerId: data.partnerId,
        dossierId: data.dossierId,
        vehicleId: data.vehicleId,
        amount: totalAmountExcludingTax,
        currency: data.currency ?? "USD",
        issueDate: data.issueDate || new Date(),
        validUntil: data.validUntil,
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
        insuranceType: data.insuranceType,
        // Langue
        quoteLanguage: data.quoteLanguage ?? "fr",
      },
    })

    revalidatePath(`/admin/${bu.toLowerCase()}/facturation`)
    return { success: true, quote }
  } catch (error: any) {
    console.error("Error creating quote:", error)
    return { error: error.message || "Erreur lors de la création du devis" }
  }
}

export async function updateQuote(
  id: string,
  data: {
    status?: QuoteStatus
    amount?: number
    currency?: string
    issueDate?: Date
    validUntil?: Date
    taxRate?: number
    items?: any[]
    paymentTerms?: string
    notes?: string
    saleType?: SaleType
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
    quoteLanguage?: string
  }
) {
  try {
    const user = await getSessionUser()
    const quote = await prisma.quote.findUnique({ where: { id } })
    if (!quote) {
      return { error: "Devis introuvable" }
    }

    await assertPermission(
      user.id,
      `${quote.businessUnit.toLowerCase()}:devis:update`
    )

    const taxRate = data.taxRate ?? quote.taxRate ?? 0
    const amount = data.amount ?? quote.amount
    const taxAmount = amount * (taxRate / 100)
    const totalAmount = amount + taxAmount

    const updated = await prisma.quote.update({
      where: { id },
      data: {
        ...data,
        taxAmount,
        totalAmount,
        // Convertir les dates string en Date si nécessaire
        blDate: data.blDate ? (typeof data.blDate === "string" ? new Date(data.blDate) : data.blDate) : undefined,
        expectedShipmentDate: data.expectedShipmentDate ? (typeof data.expectedShipmentDate === "string" ? new Date(data.expectedShipmentDate) : data.expectedShipmentDate) : undefined,
        expectedArrivalDate: data.expectedArrivalDate ? (typeof data.expectedArrivalDate === "string" ? new Date(data.expectedArrivalDate) : data.expectedArrivalDate) : undefined,
        incoterm: data.incoterm as any,
      },
    })

    revalidatePath(`/admin/${quote.businessUnit.toLowerCase()}/facturation`)
    return { success: true, quote: updated }
  } catch (error: any) {
    console.error("Error updating quote:", error)
    return { error: error.message || "Erreur lors de la mise à jour du devis" }
  }
}

export async function convertQuoteToInvoice(quoteId: string) {
  try {
    const user = await getSessionUser()
    const quote = await prisma.quote.findUnique({ where: { id: quoteId } })
    if (!quote) {
      return { error: "Devis introuvable" }
    }

    await assertPermission(
      user.id,
      `${quote.businessUnit.toLowerCase()}:devis:read`
    )
    await assertPermission(
      user.id,
      `${quote.businessUnit.toLowerCase()}:facturation:create`
    )

    // Extraire les données du champ JSON 'items'
    const itemsData = (quote.items as any) || {}
    // Si itemsData est directement un tableau, l'utiliser, sinon extraire items.items
    let items: any[] = []
    if (Array.isArray(itemsData)) {
      items = itemsData
    } else if (Array.isArray(itemsData.items)) {
      items = itemsData.items
    }
    const quoteAdditionalData = itemsData.quoteAdditionalData || {}

    // Vérifier que les items sont valides
    if (!Array.isArray(items) || items.length === 0) {
      return { error: "Le devis ne contient aucun article" }
    }

    // Créer la facture à partir du devis (transférer tous les champs d'export)
    const quoteData = quote as any
    const invoiceResult = await createInvoice({
      clientId: quote.clientId,
      partnerId: quote.partnerId ?? undefined,
      dossierId: quote.dossierId ?? undefined,
      vehicleId: quote.vehicleId ?? undefined,
      amount: quote.amount,
      currency: quote.currency,
      issueDate: quote.issueDate || new Date(),
      taxRate: quote.taxRate ?? undefined,
      items: items, // Utiliser les items extraits du JSON
      paymentTerms: (quoteAdditionalData.paymentTerms || quote.paymentTerms) ?? undefined,
      notes: quote.notes ?? undefined,
      saleType: quote.saleType ?? undefined,
      businessUnit: quote.businessUnit,
      // Transférer tous les champs d'export depuis quoteAdditionalData ou les champs directs du quote
      incoterm: quoteAdditionalData.incoterm || quoteData.incoterm,
      loadingPort: quoteAdditionalData.loadingPort || quoteData.loadingPort,
      dischargePort: quoteAdditionalData.dischargePort || quoteData.dischargePort,
      destinationCountry: quoteAdditionalData.destinationCountry || quoteData.destinationCountry,
      transportMode: quoteAdditionalData.transportMode || quoteData.transportMode,
      blNumber: quoteAdditionalData.blNumber || quoteData.blNumber,
      blDate: quoteAdditionalData.blDate ? new Date(quoteAdditionalData.blDate).toISOString() : (quoteData.blDate ? new Date(quoteData.blDate).toISOString() : undefined),
      carrierName: quoteAdditionalData.carrierName || quoteData.carrierName,
      containerNumber: quoteAdditionalData.containerNumber || quoteData.containerNumber,
      expectedShipmentDate: quoteAdditionalData.expectedShipmentDate ? new Date(quoteAdditionalData.expectedShipmentDate).toISOString() : (quoteData.expectedShipmentDate ? new Date(quoteData.expectedShipmentDate).toISOString() : undefined),
      expectedArrivalDate: quoteAdditionalData.expectedArrivalDate ? new Date(quoteAdditionalData.expectedArrivalDate).toISOString() : (quoteData.expectedArrivalDate ? new Date(quoteData.expectedArrivalDate).toISOString() : undefined),
      proformaInvoiceNumber: quoteAdditionalData.quoteReferenceNumber || quoteAdditionalData.proformaInvoiceNumber || quoteData.proformaInvoiceNumber,
      purchaseOrderNumber: quoteAdditionalData.purchaseOrderNumber || quoteData.purchaseOrderNumber,
      exportDeclarationNumber: quoteAdditionalData.exportDeclarationNumber || quoteData.exportDeclarationNumber,
      originCertificateNumber: quoteAdditionalData.originCertificateNumber || quoteData.originCertificateNumber,
      conformityCertificateNumber: quoteAdditionalData.conformityCertificateNumber || quoteData.conformityCertificateNumber,
      exportLicenseNumber: quoteAdditionalData.exportLicenseNumber || quoteData.exportLicenseNumber,
      letterOfCreditNumber: quoteAdditionalData.letterOfCreditNumber || quoteData.letterOfCreditNumber,
      exportData: quoteAdditionalData.exportData || quoteData.exportData,
      importerData: quoteAdditionalData.importerData || quoteData.importerData,
      bankingInfo: quoteAdditionalData.bankingInfo || quoteData.bankingInfo,
      insuranceValue: quoteAdditionalData.insuranceValue || quoteData.insuranceValue,
      insuranceType: quoteAdditionalData.insuranceType || quoteData.insuranceType,
      invoiceLanguage: (quoteAdditionalData.quoteLanguage || quoteData.quoteLanguage) ?? "en",
    })

    if (!invoiceResult.success) {
      return invoiceResult
    }

    // Mettre à jour le statut du devis
    await prisma.quote.update({
      where: { id: quoteId },
      data: { status: QuoteStatus.ACCEPTED },
    })

    return { success: true, invoice: invoiceResult.invoice }
  } catch (error: any) {
    console.error("Error converting quote to invoice:", error)
    return { error: error.message || "Erreur lors de la conversion du devis" }
  }
}

export async function convertQuoteToProforma(quoteId: string) {
  try {
    const user = await getSessionUser()
    const quote = await prisma.quote.findUnique({ where: { id: quoteId } })
    if (!quote) {
      return { error: "Devis introuvable" }
    }

    await assertPermission(
      user.id,
      `${quote.businessUnit.toLowerCase()}:devis:read`
    )
    await assertPermission(
      user.id,
      `${quote.businessUnit.toLowerCase()}:facturation:create`
    )

    // Extraire les données du champ JSON 'items'
    const itemsData = (quote.items as any) || {}
    // Si itemsData est directement un tableau, l'utiliser, sinon extraire items.items
    let items: any[] = []
    if (Array.isArray(itemsData)) {
      items = itemsData
    } else if (Array.isArray(itemsData.items)) {
      items = itemsData.items
    }
    const quoteAdditionalData = itemsData.quoteAdditionalData || {}

    // Vérifier que les items sont valides
    if (!Array.isArray(items) || items.length === 0) {
      return { error: "Le devis ne contient aucun article" }
    }

    // Créer le proforma à partir du devis (transférer tous les champs d'export)
    const quoteData = quote as any
    const proformaResult = await createProforma({
      clientId: quote.clientId,
      partnerId: quote.partnerId ?? undefined,
      dossierId: quote.dossierId ?? undefined,
      vehicleId: quote.vehicleId ?? undefined,
      amount: quote.amount,
      currency: quote.currency,
      issueDate: quote.issueDate || new Date(),
      taxRate: quote.taxRate ?? undefined,
      items: items, // Utiliser les items extraits du JSON
      paymentTerms: (quoteAdditionalData.paymentTerms || quote.paymentTerms) ?? undefined,
      notes: quote.notes ?? undefined,
      saleType: quote.saleType ?? undefined,
      businessUnit: quote.businessUnit,
      // Transférer tous les champs d'export depuis quoteAdditionalData ou les champs directs du quote
      incoterm: quoteAdditionalData.incoterm || quoteData.incoterm,
      loadingPort: quoteAdditionalData.loadingPort || quoteData.loadingPort,
      dischargePort: quoteAdditionalData.dischargePort || quoteData.dischargePort,
      destinationCountry: quoteAdditionalData.destinationCountry || quoteData.destinationCountry,
      transportMode: quoteAdditionalData.transportMode || quoteData.transportMode,
      blNumber: quoteAdditionalData.blNumber || quoteData.blNumber,
      blDate: quoteAdditionalData.blDate ? new Date(quoteAdditionalData.blDate).toISOString() : (quoteData.blDate ? new Date(quoteData.blDate).toISOString() : undefined),
      carrierName: quoteAdditionalData.carrierName || quoteData.carrierName,
      containerNumber: quoteAdditionalData.containerNumber || quoteData.containerNumber,
      expectedShipmentDate: quoteAdditionalData.expectedShipmentDate ? new Date(quoteAdditionalData.expectedShipmentDate).toISOString() : (quoteData.expectedShipmentDate ? new Date(quoteData.expectedShipmentDate).toISOString() : undefined),
      expectedArrivalDate: quoteAdditionalData.expectedArrivalDate ? new Date(quoteAdditionalData.expectedArrivalDate).toISOString() : (quoteData.expectedArrivalDate ? new Date(quoteData.expectedArrivalDate).toISOString() : undefined),
      proformaInvoiceNumber: quoteAdditionalData.quoteReferenceNumber || quoteAdditionalData.proformaInvoiceNumber || quoteData.proformaInvoiceNumber,
      purchaseOrderNumber: quoteAdditionalData.purchaseOrderNumber || quoteData.purchaseOrderNumber,
      exportDeclarationNumber: quoteAdditionalData.exportDeclarationNumber || quoteData.exportDeclarationNumber,
      originCertificateNumber: quoteAdditionalData.originCertificateNumber || quoteData.originCertificateNumber,
      conformityCertificateNumber: quoteAdditionalData.conformityCertificateNumber || quoteData.conformityCertificateNumber,
      exportLicenseNumber: quoteAdditionalData.exportLicenseNumber || quoteData.exportLicenseNumber,
      letterOfCreditNumber: quoteAdditionalData.letterOfCreditNumber || quoteData.letterOfCreditNumber,
      exportData: quoteAdditionalData.exportData || quoteData.exportData,
      importerData: quoteAdditionalData.importerData || quoteData.importerData,
      bankingInfo: quoteAdditionalData.bankingInfo || quoteData.bankingInfo,
      insuranceValue: quoteAdditionalData.insuranceValue || quoteData.insuranceValue,
      insuranceType: quoteAdditionalData.insuranceType || quoteData.insuranceType,
      proformaLanguage: (quoteAdditionalData.quoteLanguage || quoteData.quoteLanguage) ?? "en",
    })

    if (!proformaResult.success) {
      return proformaResult
    }

    // Mettre à jour le statut du devis
    await prisma.quote.update({
      where: { id: quoteId },
      data: { status: QuoteStatus.ACCEPTED },
    })

    return { success: true, proforma: proformaResult.proforma }
  } catch (error: any) {
    console.error("Error converting quote to proforma:", error)
    return { error: error.message || "Erreur lors de la conversion du devis en proforma" }
  }
}

export async function deleteQuote(id: string) {
  try {
    const user = await getSessionUser()
    const quote = await prisma.quote.findUnique({ where: { id } })
    if (!quote) {
      return { error: "Devis introuvable" }
    }

    await assertPermission(
      user.id,
      `${quote.businessUnit.toLowerCase()}:devis:delete`
    )

    await prisma.quote.delete({ where: { id } })
    revalidatePath(`/admin/${quote.businessUnit.toLowerCase()}/facturation`)
    return { success: true }
  } catch (error: any) {
    console.error("Error deleting quote:", error)
    return { error: error.message || "Erreur lors de la suppression du devis" }
  }
}


