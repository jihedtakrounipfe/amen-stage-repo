import { updateProforma } from "@/app/actions/proforma"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit } from "@prisma/client"
import { redirect } from "next/navigation"
import { ProformaForm } from "../../new/ProformaForm"
import { getOrCreateSettings } from "@/app/actions/settings"

export default async function EditProformaPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("trading:facturation:update")
  const { id } = await params

  const proforma = await prisma.proforma.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, name: true, email: true, clientData: true } },
      partner: { select: { id: true, name: true, type: true } },
      vehicle: { select: { id: true, brand: true, model: true, year: true } },
    },
  })

  if (!proforma) {
    return <div>Proforma introuvable</div>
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

  // Extraire les données du champ JSON items
  const itemsData = (proforma.items as any) || {}
  const exportData = itemsData.exportData || itemsData.proformaAdditionalData || {}

  async function update(formData: FormData) {
    "use server"
    const clientId = String(formData.get("clientId") || "")
    const partnerId = formData.get("partnerId") ? String(formData.get("partnerId")) : undefined
    const currency = String(formData.get("currency") || "USD")
    const issueDate = new Date(String(formData.get("issueDate") || new Date()))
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
    const proformaAdditionalDataStr = formData.get("proformaAdditionalData")

    const exportDataUpdate = exportDataStr ? JSON.parse(String(exportDataStr)) : undefined
    const importerData = importerDataStr ? JSON.parse(String(importerDataStr)) : undefined
    const bankingInfo = bankingInfoStr ? JSON.parse(String(bankingInfoStr)) : undefined
    const proformaAdditionalData = proformaAdditionalDataStr ? JSON.parse(String(proformaAdditionalDataStr)) : undefined

    const combinedItems = {
      items,
      proformaAdditionalData: {
        ...exportData,
        ...proformaAdditionalData,
        incoterm: formData.get("incoterm") ? String(formData.get("incoterm")) : exportData.incoterm,
        loadingPort: formData.get("loadingPort") ? String(formData.get("loadingPort")) : exportData.loadingPort,
        dischargePort: formData.get("dischargePort") ? String(formData.get("dischargePort")) : exportData.dischargePort,
        destinationCountry: formData.get("destinationCountry") ? String(formData.get("destinationCountry")) : exportData.destinationCountry,
        transportMode: formData.get("transportMode") ? String(formData.get("transportMode")) : exportData.transportMode,
        blNumber: formData.get("blNumber") ? String(formData.get("blNumber")) : exportData.blNumber,
        blDate: formData.get("blDate") ? String(formData.get("blDate")) : exportData.blDate,
        carrierName: formData.get("carrierName") ? String(formData.get("carrierName")) : exportData.carrierName,
        containerNumber: formData.get("containerNumber") ? String(formData.get("containerNumber")) : exportData.containerNumber,
        expectedShipmentDate: formData.get("expectedShipmentDate") ? String(formData.get("expectedShipmentDate")) : exportData.expectedShipmentDate,
        expectedArrivalDate: formData.get("expectedArrivalDate") ? String(formData.get("expectedArrivalDate")) : exportData.expectedArrivalDate,
        proformaInvoiceNumber: formData.get("proformaInvoiceNumber") ? String(formData.get("proformaInvoiceNumber")) : exportData.proformaInvoiceNumber,
        purchaseOrderNumber: formData.get("purchaseOrderNumber") ? String(formData.get("purchaseOrderNumber")) : exportData.purchaseOrderNumber,
        exportDeclarationNumber: formData.get("exportDeclarationNumber") ? String(formData.get("exportDeclarationNumber")) : exportData.exportDeclarationNumber,
        originCertificateNumber: formData.get("originCertificateNumber") ? String(formData.get("originCertificateNumber")) : exportData.originCertificateNumber,
        conformityCertificateNumber: formData.get("conformityCertificateNumber") ? String(formData.get("conformityCertificateNumber")) : exportData.conformityCertificateNumber,
        exportLicenseNumber: formData.get("exportLicenseNumber") ? String(formData.get("exportLicenseNumber")) : exportData.exportLicenseNumber,
        letterOfCreditNumber: formData.get("letterOfCreditNumber") ? String(formData.get("letterOfCreditNumber")) : exportData.letterOfCreditNumber,
        exportData: exportDataUpdate || exportData.exporterData || exportData.exportData,
        importerData: importerData || exportData.importerData,
        bankingInfo: bankingInfo || exportData.bankingInfo,
        insuranceValue: formData.get("insuranceValue") ? parseFloat(String(formData.get("insuranceValue"))) : exportData.insuranceValue,
        insuranceType: formData.get("insuranceType") ? String(formData.get("insuranceType")) : exportData.insuranceType,
        proformaLanguage: formData.get("proformaLanguage") ? String(formData.get("proformaLanguage")) : exportData.proformaLanguage || "en",
        paymentTerms,
      },
    }

    const res = await updateProforma(id, {
      clientId,
      partnerId,
      amount,
      currency,
      issueDate,
      taxRate,
      items: combinedItems as any,
      notes,
      saleType,
    })

    if (res.success) {
      redirect(`/admin/trading/facturation/proforma/${id}`)
    }
  }

  // Préparer les données initiales pour le formulaire
  const initialData = {
    ...proforma,
    items: itemsData,
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
          Éditer le proforma {proforma.number}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
          Modifier les informations du proforma
        </p>
      </div>

      <form action={update}>
        <ProformaForm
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
