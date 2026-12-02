import { createInvoice } from "@/app/actions/invoice"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit } from "@prisma/client"
import { redirect } from "next/navigation"
import { InvoiceForm } from "./InvoiceForm"
import { getOrCreateSettings } from "@/app/actions/settings"

export default async function NewInvoicePage() {
  await requirePermission("amen:facturation:create")

  const clients = await prisma.user.findMany({
    where: { role: "CLIENT" },
    select: { id: true, name: true, email: true, clientData: true },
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

  // Charger les settings Trading pour les informations exportateur et bancaires
  const { settings } = await getOrCreateSettings(BusinessUnit.AMEN)
  const tradingSettings = (settings.data as any) || {}

  async function create(formData: FormData) {
    "use server"
    const clientId = String(formData.get("clientId") || "")
    const partnerId = formData.get("partnerId") ? String(formData.get("partnerId")) : undefined
    const currency = String(formData.get("currency") || "TND")
    const issueDate = new Date(String(formData.get("issueDate") || new Date()))
    const dueDate = formData.get("dueDate") ? new Date(String(formData.get("dueDate"))) : undefined
    const taxRate = parseFloat(String(formData.get("taxRate") || "0"))
    const paymentTerms = String(formData.get("paymentTerms") || "").trim() || undefined
    const notes = String(formData.get("notes") || "").trim() || undefined
    const saleType = formData.get("saleType") ? String(formData.get("saleType")) as any : undefined

    // RÃ©cupÃ©rer les articles depuis le formulaire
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

    // Calculer le montant total Ã  partir des articles
    const amount = items.reduce((sum, item) => sum + item.total, 0)

    // RÃ©cupÃ©rer les donnÃ©es JSON
    const exportDataStr = formData.get("exportData")
    const importerDataStr = formData.get("importerData")
    const bankingInfoStr = formData.get("bankingInfo")
    
    const exportData = exportDataStr ? JSON.parse(String(exportDataStr)) : undefined
    const importerData = importerDataStr ? JSON.parse(String(importerDataStr)) : undefined
    const bankingInfo = bankingInfoStr ? JSON.parse(String(bankingInfoStr)) : undefined

    const res = await createInvoice({
      clientId,
      partnerId,
      amount,
      currency,
      issueDate,
      dueDate,
      taxRate,
      items,
      paymentTerms,
      notes,
      saleType,
      businessUnit: BusinessUnit.AMEN,
      // Nouveaux champs d'export
      incoterm: formData.get("incoterm") ? String(formData.get("incoterm")) : undefined,
      loadingPort: formData.get("loadingPort") ? String(formData.get("loadingPort")) : undefined,
      dischargePort: formData.get("dischargePort") ? String(formData.get("dischargePort")) : undefined,
      destinationCountry: formData.get("destinationCountry") ? String(formData.get("destinationCountry")) : undefined,
      transportMode: formData.get("transportMode") ? String(formData.get("transportMode")) : undefined,
      blNumber: formData.get("blNumber") ? String(formData.get("blNumber")) : undefined,
      blDate: formData.get("blDate") ? String(formData.get("blDate")) : undefined,
      carrierName: formData.get("carrierName") ? String(formData.get("carrierName")) : undefined,
      containerNumber: formData.get("containerNumber") ? String(formData.get("containerNumber")) : undefined,
      expectedShipmentDate: formData.get("expectedShipmentDate") ? String(formData.get("expectedShipmentDate")) : undefined,
      expectedArrivalDate: formData.get("expectedArrivalDate") ? String(formData.get("expectedArrivalDate")) : undefined,
      // RÃ©fÃ©rences
      proformaInvoiceNumber: formData.get("proformaInvoiceNumber") ? String(formData.get("proformaInvoiceNumber")) : undefined,
      purchaseOrderNumber: formData.get("purchaseOrderNumber") ? String(formData.get("purchaseOrderNumber")) : undefined,
      exportDeclarationNumber: formData.get("exportDeclarationNumber") ? String(formData.get("exportDeclarationNumber")) : undefined,
      originCertificateNumber: formData.get("originCertificateNumber") ? String(formData.get("originCertificateNumber")) : undefined,
      conformityCertificateNumber: formData.get("conformityCertificateNumber") ? String(formData.get("conformityCertificateNumber")) : undefined,
      exportLicenseNumber: formData.get("exportLicenseNumber") ? String(formData.get("exportLicenseNumber")) : undefined,
      letterOfCreditNumber: formData.get("letterOfCreditNumber") ? String(formData.get("letterOfCreditNumber")) : undefined,
      // DonnÃ©es exportateur/importateur/bancaires
      exportData,
      importerData,
      bankingInfo,
      // Assurance
      insuranceValue: formData.get("insuranceValue") ? parseFloat(String(formData.get("insuranceValue"))) : undefined,
      insuranceType: formData.get("insuranceType") ? String(formData.get("insuranceType")) : undefined,
      // Langue
      invoiceLanguage: formData.get("invoiceLanguage") ? String(formData.get("invoiceLanguage")) : "en",
    })

    if (res.success) {
      redirect(`/admin/amen/facturation/factures/${(res as any).invoice.id}`)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-amen-primary to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
          Nouvelle facture
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
          Créer une nouvelle facture
        </p>
      </div>

      <form action={create}>
        <InvoiceForm 
          clients={clients} 
          partners={partners} 
          vehicles={vehicles}
          tradingSettings={tradingSettings}
        />
      </form>
    </div>
  )
}

