import { updateInvoice } from "@/app/actions/invoice"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit } from "@prisma/client"
import { redirect } from "next/navigation"
import { InvoiceForm } from "../../new/InvoiceForm"
import { getOrCreateSettings } from "@/app/actions/settings"

export default async function EditInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("trading:facturation:update")
  const { id } = await params

  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, name: true, email: true, clientData: true } },
      partner: { select: { id: true, name: true, type: true } },
      vehicle: { select: { id: true, brand: true, model: true, year: true } },
    },
  })

  if (!invoice) {
    return <div>Facture introuvable</div>
  }

  const clients = await prisma.user.findMany({
    where: { role: "CLIENT" },
    select: { id: true, name: true, email: true, clientData: true },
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

  const { settings } = await getOrCreateSettings(BusinessUnit.TRADING)
  const tradingSettings = (settings.data as any) || {}

  async function update(formData: FormData) {
    "use server"
    const clientId = String(formData.get("clientId") || "")
    const partnerId = formData.get("partnerId") ? String(formData.get("partnerId")) : undefined
    const currency = String(formData.get("currency") || "USD")
    const issueDate = new Date(String(formData.get("issueDate") || new Date()))
    const dueDate = formData.get("dueDate") ? new Date(String(formData.get("dueDate"))) : undefined
    const taxRate = parseFloat(String(formData.get("taxRate") || "0"))
    const paymentTerms = String(formData.get("paymentTerms") || "").trim() || undefined
    const notes = String(formData.get("notes") || "").trim() || undefined
    const saleType = formData.get("saleType") ? String(formData.get("saleType")) as any : undefined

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

    const amount = items.reduce((sum, item) => sum + item.total, 0)

    const exportDataStr = formData.get("exportData")
    const importerDataStr = formData.get("importerData")
    const bankingInfoStr = formData.get("bankingInfo")

    const exportData = exportDataStr ? JSON.parse(String(exportDataStr)) : undefined
    const importerData = importerDataStr ? JSON.parse(String(importerDataStr)) : undefined
    const bankingInfo = bankingInfoStr ? JSON.parse(String(bankingInfoStr)) : undefined

    const res = await updateInvoice(id, {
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
      invoiceLanguage: formData.get("invoiceLanguage") ? String(formData.get("invoiceLanguage")) : invoice.invoiceLanguage,
      // Transférer tous les champs d'export
      incoterm: formData.get("incoterm") ? String(formData.get("incoterm")) : invoice.incoterm,
      loadingPort: formData.get("loadingPort") ? String(formData.get("loadingPort")) : invoice.loadingPort,
      dischargePort: formData.get("dischargePort") ? String(formData.get("dischargePort")) : invoice.dischargePort,
      destinationCountry: formData.get("destinationCountry") ? String(formData.get("destinationCountry")) : invoice.destinationCountry,
      transportMode: formData.get("transportMode") ? String(formData.get("transportMode")) : invoice.transportMode,
      blNumber: formData.get("blNumber") ? String(formData.get("blNumber")) : invoice.blNumber,
      blDate: formData.get("blDate") ? (formData.get("blDate") ? new Date(String(formData.get("blDate"))) : undefined) : invoice.blDate,
      carrierName: formData.get("carrierName") ? String(formData.get("carrierName")) : invoice.carrierName,
      containerNumber: formData.get("containerNumber") ? String(formData.get("containerNumber")) : invoice.containerNumber,
      expectedShipmentDate: formData.get("expectedShipmentDate") ? (formData.get("expectedShipmentDate") ? new Date(String(formData.get("expectedShipmentDate"))) : undefined) : invoice.expectedShipmentDate,
      expectedArrivalDate: formData.get("expectedArrivalDate") ? (formData.get("expectedArrivalDate") ? new Date(String(formData.get("expectedArrivalDate"))) : undefined) : invoice.expectedArrivalDate,
      proformaInvoiceNumber: formData.get("proformaInvoiceNumber") ? String(formData.get("proformaInvoiceNumber")) : invoice.proformaInvoiceNumber,
      purchaseOrderNumber: formData.get("purchaseOrderNumber") ? String(formData.get("purchaseOrderNumber")) : invoice.purchaseOrderNumber,
      exportDeclarationNumber: formData.get("exportDeclarationNumber") ? String(formData.get("exportDeclarationNumber")) : invoice.exportDeclarationNumber,
      originCertificateNumber: formData.get("originCertificateNumber") ? String(formData.get("originCertificateNumber")) : invoice.originCertificateNumber,
      conformityCertificateNumber: formData.get("conformityCertificateNumber") ? String(formData.get("conformityCertificateNumber")) : invoice.conformityCertificateNumber,
      exportLicenseNumber: formData.get("exportLicenseNumber") ? String(formData.get("exportLicenseNumber")) : invoice.exportLicenseNumber,
      letterOfCreditNumber: formData.get("letterOfCreditNumber") ? String(formData.get("letterOfCreditNumber")) : invoice.letterOfCreditNumber,
      exportData,
      importerData,
      bankingInfo,
      insuranceValue: formData.get("insuranceValue") ? parseFloat(String(formData.get("insuranceValue"))) : invoice.insuranceValue,
      insuranceType: formData.get("insuranceType") ? String(formData.get("insuranceType")) : (invoice as any).insuranceType,
    })

    if (res.success) {
      redirect(`/admin/trading/facturation/factures/${id}`)
    }
  }

  // Préparer les données initiales pour le formulaire
  const initialData = {
    ...invoice,
    items: Array.isArray(invoice.items) ? invoice.items : [],
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
          Éditer la facture {invoice.number}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
          Modifier les informations de la facture
        </p>
      </div>

      <form action={update}>
        <InvoiceForm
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
