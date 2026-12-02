import { createQuote } from "@/app/actions/quote"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit } from "@prisma/client"
import { redirect } from "next/navigation"
import { QuoteForm } from "./QuoteForm"
import { getOrCreateSettings } from "@/app/actions/settings"

export default async function NewQuotePage() {
  await requirePermission("amen:devis:create")

  const clients = await prisma.user.findMany({
    where: { role: "CLIENT" },
    select: { id: true, name: true, email: true, clientData: true }, // Include clientData
    take: 100,
  })

  const partners = await prisma.businessPartner.findMany({
    where: { businessUnit: BusinessUnit.AMEN, isActive: true },
    select: { id: true, name: true, type: true },
  })

  const vehicles = await prisma.vehicle.findMany({
    where: { businessUnit: BusinessUnit.AMEN },
    select: { 
      id: true, 
      brand: true, 
      model: true, 
      year: true, 
      price: true,
      vin: true,
      chassisNumber: true,
      registrationNumber: true,
      countryOfOrigin: true,
      hsCode: true,
      weight: true,
      mileage: true,
    },
    take: 100,
  })

  // Load Trading settings for exporter and banking information
  const { settings } = await getOrCreateSettings(BusinessUnit.AMEN)
  const tradingSettings = (settings.data as any) || {}

  async function create(formData: FormData) {
    "use server"
    const clientId = String(formData.get("clientId") || "")
    const partnerId = formData.get("partnerId") ? String(formData.get("partnerId")) : undefined
    const currency = String(formData.get("currency") || "TND")
    const issueDate = new Date(String(formData.get("issueDate") || new Date()))
    const validUntil = formData.get("validUntil") ? new Date(String(formData.get("validUntil"))) : undefined
    const taxRate = parseFloat(String(formData.get("taxRate") || "0"))
    const paymentTerms = String(formData.get("paymentTerms") || "").trim() || undefined
    const notes = String(formData.get("notes") || "").trim() || undefined
    const saleType = formData.get("saleType") ? String(formData.get("saleType")) as any : undefined

    // Retrieve items from the form
    const items: any[] = []
    let index = 0
    while (formData.get(`items[${index}][description]`)) {
      const description = String(formData.get(`items[${index}][description]`) || "")
      const quantity = parseFloat(String(formData.get(`items[${index}][quantity]`) || "1"))
      const unitPrice = parseFloat(String(formData.get(`items[${index}][unitPrice]`) || "0"))
      const vehicleId = formData.get(`items[${index}][vehicleId]`) ? String(formData.get(`items[${index}][vehicleId]`)) : undefined

      if (description) {
        items.push({
          description,
          quantity,
          unitPrice,
          total: quantity * unitPrice,
          vehicleId,
          vin: formData.get(`items[${index}][vin]`) ? String(formData.get(`items[${index}][vin]`)) : undefined,
          chassisNumber: formData.get(`items[${index}][chassisNumber]`) ? String(formData.get(`items[${index}][chassisNumber]`)) : undefined,
          registrationNumber: formData.get(`items[${index}][registrationNumber]`) ? String(formData.get(`items[${index}][registrationNumber]`)) : undefined,
          mileage: formData.get(`items[${index}][mileage]`) ? parseFloat(String(formData.get(`items[${index}][mileage]`))) : undefined,
          weight: formData.get(`items[${index}][weight]`) ? parseFloat(String(formData.get(`items[${index}][weight]`))) : undefined,
          hsCode: formData.get(`items[${index}][hsCode]`) ? String(formData.get(`items[${index}][hsCode]`)) : undefined,
          countryOfOrigin: formData.get(`items[${index}][countryOfOrigin]`) ? String(formData.get(`items[${index}][countryOfOrigin]`)) : undefined,
          originCertificate: formData.get(`items[${index}][originCertificate]`) ? String(formData.get(`items[${index}][originCertificate]`)) : undefined,
          conformityCertificate: formData.get(`items[${index}][conformityCertificate]`) ? String(formData.get(`items[${index}][conformityCertificate]`)) : undefined,
          nonGageCertificate: formData.get(`items[${index}][nonGageCertificate]`) ? String(formData.get(`items[${index}][nonGageCertificate]`)) : undefined,
        })
      }
      index++
    }

    // Calculate total amount from items
    const amount = items.reduce((sum, item) => sum + item.total, 0)

    // Retrieve JSON data
    const exportDataStr = formData.get("exportData")
    const importerDataStr = formData.get("importerData")
    const bankingInfoStr = formData.get("bankingInfo")
    const quoteAdditionalDataStr = formData.get("quoteAdditionalData") // New field for quote specific data

    const exportData = exportDataStr ? JSON.parse(String(exportDataStr)) : undefined
    const importerData = importerDataStr ? JSON.parse(String(importerDataStr)) : undefined
    const bankingInfo = bankingInfoStr ? JSON.parse(String(bankingInfoStr)) : undefined
    const quoteAdditionalData = quoteAdditionalDataStr ? JSON.parse(String(quoteAdditionalDataStr)) : undefined

    const res = await createQuote({
      clientId,
      partnerId,
      amount,
      currency,
      issueDate,
      validUntil,
      taxRate,
      items,
      notes,
      saleType,
      businessUnit: BusinessUnit.AMEN,
      // Pass additional quote data directly
      incoterm: quoteAdditionalData?.incoterm,
      loadingPort: quoteAdditionalData?.loadingPort,
      dischargePort: quoteAdditionalData?.dischargePort,
      destinationCountry: quoteAdditionalData?.destinationCountry,
      transportMode: quoteAdditionalData?.transportMode,
      // Note: blNumber, blDate, carrierName, containerNumber, expectedShipmentDate, expectedArrivalDate are not included for quotes
      purchaseOrderNumber: quoteAdditionalData?.purchaseOrderNumber,
      exportDeclarationNumber: quoteAdditionalData?.exportDeclarationNumber,
      originCertificateNumber: quoteAdditionalData?.originCertificateNumber,
      conformityCertificateNumber: quoteAdditionalData?.conformityCertificateNumber,
      exportLicenseNumber: quoteAdditionalData?.exportLicenseNumber,
      letterOfCreditNumber: quoteAdditionalData?.letterOfCreditNumber,
      // Note: insuranceValue and insuranceType are not included for quotes
      quoteLanguage: quoteAdditionalData?.quoteLanguage,
      exportData,
      importerData,
      bankingInfo,
      paymentTerms,
    })

    if (res.success) {
      redirect(`/admin/amen/facturation/devis/${(res as any).quote.id}`)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-amen-primary to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
          Nouveau devis
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
          Créer un nouveau devis
        </p>
      </div>

      <form action={create}>
        <QuoteForm
          clients={clients}
          partners={partners}
          vehicles={vehicles}
          tradingSettings={tradingSettings}
        />
      </form>
    </div>
  )
}

