import { createQuote } from "@/app/actions/quote"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit } from "@prisma/client"
import { redirect } from "next/navigation"
import { QuoteForm } from "./QuoteForm"
import { getOrCreateSettings } from "@/app/actions/settings"
import { getQuoteRequestById } from "@/app/actions/quote-request"
import { linkQuoteRequestToQuote } from "@/app/actions/quote-request"

export default async function NewQuotePage({
  searchParams,
}: {
  searchParams: Promise<{ quoteRequestId?: string; clientEmail?: string; clientName?: string; vehicleId?: string; destinationCountry?: string }>
}) {
  await requirePermission("trading:devis:create")

  const params = await searchParams
  let initialData: any = null
  let quoteRequestId: string | undefined = params.quoteRequestId

  // Si quoteRequestId est fourni, récupérer les données de la demande
  if (quoteRequestId) {
    const requestResult = await getQuoteRequestById(quoteRequestId)
    if (requestResult.success && requestResult.request) {
      const request = requestResult.request
      initialData = {
        clientEmail: request.email,
        clientName: request.name,
        vehicleId: request.vehicleId,
        destinationCountry: request.destinationCountry,
      }
    }
  } else if (params.clientEmail || params.clientName) {
    // Sinon, utiliser les query params directs
    initialData = {
      clientEmail: params.clientEmail,
      clientName: params.clientName,
      vehicleId: params.vehicleId,
      destinationCountry: params.destinationCountry,
    }
  }

  const clients = await prisma.user.findMany({
    where: { role: "CLIENT" },
    select: { id: true, name: true, email: true, clientData: true }, // Include clientData
    take: 100,
  })

  const partners = await prisma.businessPartner.findMany({
    where: { businessUnit: BusinessUnit.TRADING, isActive: true },
    select: { id: true, name: true, type: true },
  })

  const vehicles = await prisma.vehicle.findMany({
    where: { businessUnit: BusinessUnit.TRADING },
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
  const { settings } = await getOrCreateSettings(BusinessUnit.TRADING)
  const tradingSettings = (settings.data as any) || {}

  async function create(formData: FormData) {
    "use server"
    const clientId = String(formData.get("clientId") || "")
    const partnerId = formData.get("partnerId") ? String(formData.get("partnerId")) : undefined
    const currency = String(formData.get("currency") || "USD")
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

    const quoteRequestIdParam = formData.get("quoteRequestId") ? String(formData.get("quoteRequestId")) : undefined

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
      businessUnit: BusinessUnit.TRADING,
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
      const quoteId = (res as any).quote.id
      
      // Si le devis a été créé depuis une demande, lier les deux
      if (quoteRequestIdParam) {
        await linkQuoteRequestToQuote(quoteRequestIdParam, quoteId)
      }
      
      redirect(`/admin/trading/facturation/devis/${quoteId}`)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
          Nouveau devis
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
          Créer un nouveau devis
        </p>
      </div>

      <form action={create}>
        {quoteRequestId && (
          <input type="hidden" name="quoteRequestId" value={quoteRequestId} />
        )}
        <QuoteForm
          clients={clients}
          partners={partners}
          vehicles={vehicles}
          tradingSettings={tradingSettings}
          initialData={initialData}
        />
      </form>
    </div>
  )
}

