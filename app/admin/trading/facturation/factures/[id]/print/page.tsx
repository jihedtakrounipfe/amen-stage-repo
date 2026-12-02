import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { getIncotermLabel } from "@/lib/incoterms"
import { getOrCreateSettings } from "@/app/actions/settings"
import { resolveExportCompanyName } from "@/lib/brand"
import { BusinessUnit } from "@prisma/client"
import type { Metadata } from "next"
import "./print.css"

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    select: { number: true },
  })
  return {
    title: `Facture ${invoice?.number || id}`,
  }
}

export default async function InvoicePrintPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("trading:facturation:read")
  const { id } = await params

  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, name: true, email: true } },
      partner: { select: { id: true, name: true, type: true } },
    },
  })

  if (!invoice) {
    return <div>Facture introuvable</div>
  }

  // Fonction pour formater les dates selon la langue
  const formatDate = (date: Date) => {
    const dateObj = new Date(date)
    const locale = invoice.invoiceLanguage === "fr" ? "fr-FR" : invoice.invoiceLanguage === "ar" ? "ar-SA" : "en-US"
    const options: Intl.DateTimeFormatOptions = { 
      year: "numeric", 
      month: "long", 
      day: "numeric" 
    }
    return dateObj.toLocaleDateString(locale, options)
  }

  const formatDateShort = (date: Date) => {
    const dateObj = new Date(date)
    const locale = invoice.invoiceLanguage === "fr" ? "fr-FR" : invoice.invoiceLanguage === "ar" ? "ar-SA" : "en-US"
    const options: Intl.DateTimeFormatOptions = { 
      year: "numeric", 
      month: "short", 
      day: "numeric" 
    }
    return dateObj.toLocaleDateString(locale, options)
  }

  const isBilingual = invoice.invoiceLanguage === "bilingual"

  // Labels selon la langue
  const labels = {
    en: {
      invoice: "INVOICE",
      invoiceNumber: "Invoice No.",
      date: "Date",
      dueDate: "Due Date",
      seller: "SELLER / EXPORTER",
      buyer: "BUYER / IMPORTER",
      shippingInfo: "SHIPPING INFORMATION",
      paymentTerms: "Payment Terms",
      items: "ITEMS",
      description: "Description",
      quantity: "Qty",
      unitPrice: "Unit Price",
      total: "Total",
      subtotal: "Subtotal",
      tax: "Tax",
      totalAmount: "TOTAL AMOUNT",
      notes: "Notes",
      bankDetails: "BANKING DETAILS",
      bankName: "Bank Name",
      location: "Location",
      accountNumber: "Account Number",
      currency: "Currency",
      paymentReference: "Payment Reference",
      incoterm: "Incoterm",
      loadingPort: "Loading Port",
      dischargePort: "Discharge Port",
      destination: "Destination",
      blNumber: "B/L Number",
      blDate: "B/L Date",
      carrier: "Carrier",
      container: "Container",
      shipmentDate: "Expected Shipment",
      arrivalDate: "Expected Arrival",
      transportMode: "Transport Mode",
      insurance: "Insurance Value",
      references: "REFERENCES",
      proforma: "Proforma Invoice",
      po: "Purchase Order",
      exportDecl: "Export Declaration",
      originCert: "Origin Certificate",
      conformityCert: "Conformity Certificate",
      exportLicense: "Export License",
      letterOfCredit: "Letter of Credit",
      vehicleDetails: "VEHICLE DETAILS",
      vin: "VIN",
      chassis: "Chassis Number",
      registration: "Registration",
      mileage: "Mileage",
      weight: "Weight",
      hsCode: "HS Code",
      countryOfOrigin: "Country of Origin",
      page: "Page",
      of: "of",
    },
    fr: {
      invoice: "FACTURE",
      invoiceNumber: "N° de facture",
      date: "Date",
      dueDate: "Date d'échéance",
      seller: "VENDEUR / EXPORTATEUR",
      buyer: "ACHETEUR / IMPORTATEUR",
      shippingInfo: "INFORMATIONS D'EXPÉDITION",
      paymentTerms: "Conditions de paiement",
      items: "ARTICLES",
      description: "Description",
      quantity: "Qté",
      unitPrice: "Prix unitaire",
      total: "Total",
      subtotal: "Sous-total",
      tax: "Taxe",
      totalAmount: "MONTANT TOTAL",
      notes: "Notes",
      bankDetails: "COORDONNÉES BANCAIRES",
      bankName: "Nom de la banque",
      accountNumber: "Numéro de compte",
      currency: "Devise",
      paymentReference: "Référence de paiement",
      location: "Localisation",
      incoterm: "Incoterm",
      loadingPort: "Port de chargement",
      dischargePort: "Port de déchargement",
      destination: "Destination",
      blNumber: "N° B/L",
      blDate: "Date B/L",
      carrier: "Transporteur",
      container: "Conteneur",
      shipmentDate: "Expédition prévue",
      arrivalDate: "Arrivée prévue",
      transportMode: "Mode de transport",
      insurance: "Valeur d'assurance",
      references: "RÉFÉRENCES",
      proforma: "Facture proforma",
      po: "Bon de commande",
      exportDecl: "Déclaration d'export",
      originCert: "Certificat d'origine",
      conformityCert: "Certificat de conformité",
      exportLicense: "Licence d'export",
      letterOfCredit: "Lettre de crédit",
      vehicleDetails: "DÉTAILS VÉHICULE",
      vin: "VIN",
      chassis: "Numéro de châssis",
      registration: "Immatriculation",
      mileage: "Kilométrage",
      weight: "Poids",
      hsCode: "Code HS",
      countryOfOrigin: "Pays d'origine",
      page: "Page",
      of: "sur",
    },
  }

  const getLabel = (key: keyof typeof labels.en) => {
    if (isBilingual) {
      return `${labels.fr[key]} / ${labels.en[key]}`
    }
    return invoice.invoiceLanguage === "fr" ? labels.fr[key] : labels.en[key]
  }

  const { settings } = await getOrCreateSettings(BusinessUnit.TRADING)
  const tradingSettings = (settings.data as any) || {}
  const exportDataRaw = (invoice.exportData as any) || {}
  const exportData = {
    ...exportDataRaw,
    companyName: resolveExportCompanyName(
      exportDataRaw.companyName || tradingSettings.exportCompanyName
    ),
    address: exportDataRaw.address || tradingSettings.exportAddress || "",
    city: exportDataRaw.city || tradingSettings.exportCity || "",
    postalCode: exportDataRaw.postalCode || tradingSettings.exportPostalCode || "",
    country: exportDataRaw.country || tradingSettings.exportCountry || "",
  }
  const importerData = (invoice.importerData as any) || {}
  const bankingInfo = (invoice.bankingInfo as any) || {}
  const items = Array.isArray(invoice.items) ? (invoice.items as any[]) : []

  return (
    <div className="invoice-print-container">
      <div className="invoice-content">
        {/* En-tête */}
        <div className="invoice-header mb-3">
          <div className="flex justify-between items-start">
            <div className="flex-1">
              <h1 className="text-3xl font-bold mb-0.5">{getLabel("invoice")}</h1>
              <div className="text-sm space-y-0">
                <div><strong>{getLabel("invoiceNumber")}:</strong> {invoice.number}</div>
                <div><strong>{getLabel("date")}:</strong> {formatDate(invoice.issueDate)}</div>
                {invoice.dueDate && (
                  <div><strong>{getLabel("dueDate")}:</strong> {formatDate(invoice.dueDate)}</div>
                )}
              </div>
            </div>
            <div className="text-right">
              {exportData.companyName && (
                <div className="font-bold text-lg mb-1">{exportData.companyName}</div>
              )}
              {exportData.address && <div className="text-sm">{exportData.address}</div>}
              {exportData.city && exportData.postalCode && (
                <div className="text-sm">{exportData.postalCode} {exportData.city}</div>
              )}
              {exportData.country && <div className="text-sm">{exportData.country}</div>}
            </div>
          </div>
        </div>

        {/* Exportateur et Importateur */}
        <div className="grid grid-cols-2 gap-2 mb-2">
          <div className="border border-gray-300 p-1.5">
            <h3 className="font-bold text-sm mb-0.5 uppercase">{getLabel("seller")}</h3>
            {exportData.companyName && <div className="font-semibold text-sm">{exportData.companyName}</div>}
            {exportData.address && <div className="text-sm">{exportData.address}</div>}
            {exportData.city && exportData.postalCode && (
              <div className="text-sm">{exportData.postalCode} {exportData.city}</div>
            )}
            {exportData.country && <div className="text-sm">{exportData.country}</div>}
            <div className="text-sm mt-0.5 space-y-0">
              {exportData.registrationNumber && <div>Reg: {exportData.registrationNumber}</div>}
              {exportData.eori && <div>EORI: {exportData.eori}</div>}
              {exportData.vatNumber && <div>VAT: {exportData.vatNumber}</div>}
              {exportData.dubaiLicense && <div>License: {exportData.dubaiLicense}</div>}
              {exportData.phone && <div>Tel: {exportData.phone}</div>}
              {exportData.email && <div>Email: {exportData.email}</div>}
            </div>
          </div>

          <div className="border border-gray-300 p-1.5">
            <h3 className="font-bold text-sm mb-0.5 uppercase">{getLabel("buyer")}</h3>
            {importerData.companyName && <div className="font-semibold text-sm">{importerData.companyName}</div>}
            {importerData.address && <div className="text-sm">{importerData.address}</div>}
            {importerData.city && importerData.postalCode && (
              <div className="text-sm">{importerData.postalCode} {importerData.city}</div>
            )}
            {importerData.country && <div className="text-sm">{importerData.country}</div>}
            <div className="text-sm mt-0.5 space-y-0">
              {importerData.registrationNumber && <div>Reg: {importerData.registrationNumber}</div>}
              {importerData.eori && <div>EORI: {importerData.eori}</div>}
              {importerData.vatNumber && <div>VAT: {importerData.vatNumber}</div>}
              {importerData.phone && <div>Tel: {importerData.phone}</div>}
              {importerData.email && <div>Email: {importerData.email}</div>}
            </div>
          </div>
        </div>

        {/* Informations d'expédition */}
        {(invoice.incoterm || invoice.loadingPort || invoice.dischargePort || invoice.transportMode) ? (
          <div className="border border-gray-300 p-1.5 mb-2">
            <h3 className="font-bold text-sm mb-0.5 uppercase">{getLabel("shippingInfo")}</h3>
            <div className="grid grid-cols-3 gap-2 text-sm">
              {invoice.incoterm && (
                <div>
                  <strong>{getLabel("incoterm")}:</strong> {getIncotermLabel(invoice.incoterm)}
                </div>
              )}
              {invoice.transportMode && (
                <div>
                  <strong>{getLabel("transportMode")}:</strong> {invoice.transportMode}
                </div>
              )}
              {invoice.loadingPort && (
                <div>
                  <strong>{getLabel("loadingPort")}:</strong> {invoice.loadingPort}
                </div>
              )}
              {invoice.dischargePort && (
                <div>
                  <strong>{getLabel("dischargePort")}:</strong> {invoice.dischargePort}
                </div>
              )}
              {invoice.destinationCountry && (
                <div>
                  <strong>{getLabel("destination")}:</strong> {invoice.destinationCountry}
                </div>
              )}
              {invoice.blNumber && (
                <div>
                  <strong>{getLabel("blNumber")}:</strong> {invoice.blNumber}
                </div>
              )}
              {invoice.blDate && (
                <div>
                  <strong>{getLabel("blDate")}:</strong> {formatDateShort(invoice.blDate)}
                </div>
              )}
              {invoice.carrierName && (
                <div>
                  <strong>{getLabel("carrier")}:</strong> {invoice.carrierName}
                </div>
              )}
              {invoice.containerNumber && (
                <div>
                  <strong>{getLabel("container")}:</strong> {invoice.containerNumber}
                </div>
              )}
              {invoice.expectedShipmentDate && (
                <div>
                  <strong>{getLabel("shipmentDate")}:</strong> {formatDateShort(invoice.expectedShipmentDate)}
                </div>
              )}
              {invoice.expectedArrivalDate && (
                <div>
                  <strong>{getLabel("arrivalDate")}:</strong> {formatDateShort(invoice.expectedArrivalDate)}
                </div>
              )}
              {invoice.insuranceValue != null && Number(invoice.insuranceValue) > 0 ? (
                <div>
                  <strong>{getLabel("insurance")}:</strong> {Number(invoice.insuranceValue).toFixed(2)} {invoice.currency}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Articles */}
        {items.length > 0 ? (
          <div className="mb-2">
            <h3 className="font-bold text-sm mb-0.5 uppercase">{getLabel("items")}</h3>
            <table className="w-full border-collapse border border-gray-300 text-sm">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-300 p-1.5 text-left">{getLabel("description")}</th>
                  <th className="border border-gray-300 p-1.5 text-center w-20">{getLabel("quantity")}</th>
                  <th className="border border-gray-300 p-1.5 text-right w-24">{getLabel("unitPrice")}</th>
                  <th className="border border-gray-300 p-1.5 text-right w-24">{getLabel("total")}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item: any, index: number) => {
                  const quantity = Number(item.quantity) || 1
                  const unitPrice = Number(item.unitPrice) || 0
                  const total = Number(item.total) || (quantity * unitPrice)
                  
                  return (
                    <tr key={`item-${index}`}>
                      <td className="border border-gray-300 p-1.5">
                        <div className="font-medium text-sm">{String(item.description || "Article")}</div>
                        {(item.vin || item.chassisNumber || item.registrationNumber) && (
                          <div className="text-xs mt-0 text-gray-600 space-y-0">
                            {item.vin && <div>VIN: {String(item.vin)}</div>}
                            {item.chassisNumber && <div>Chassis: {String(item.chassisNumber)}</div>}
                            {item.registrationNumber && <div>Reg: {String(item.registrationNumber)}</div>}
                            {item.mileage && <div>Mileage: {Number(item.mileage).toLocaleString()} km</div>}
                            {item.weight && <div>Weight: {Number(item.weight)} kg</div>}
                            {item.hsCode && <div>HS Code: {String(item.hsCode)}</div>}
                            {item.countryOfOrigin && <div>Origin: {String(item.countryOfOrigin)}</div>}
                          </div>
                        )}
                      </td>
                      <td className="border border-gray-300 p-1.5 text-center">{quantity}</td>
                      <td className="border border-gray-300 p-1.5 text-right">{unitPrice.toFixed(2)} {invoice.currency}</td>
                      <td className="border border-gray-300 p-1.5 text-right font-medium">
                        {total.toFixed(2)} {invoice.currency}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3} className="border border-gray-300 p-1.5 text-right font-medium">
                    {getLabel("subtotal")}:
                  </td>
                  <td className="border border-gray-300 p-1.5 text-right font-medium">
                    {Number(invoice.amount).toFixed(2)} {invoice.currency}
                  </td>
                </tr>
                {invoice.taxAmount && Number(invoice.taxAmount) > 0 ? (
                  <tr>
                    <td colSpan={3} className="border border-gray-300 p-1.5 text-right">
                      {getLabel("tax")} ({Number(invoice.taxRate || 0)}%):
                    </td>
                    <td className="border border-gray-300 p-1.5 text-right">
                      {Number(invoice.taxAmount).toFixed(2)} {invoice.currency}
                    </td>
                  </tr>
                ) : null}
                <tr className="bg-gray-100">
                  <td colSpan={3} className="border border-gray-300 p-1.5 text-right font-bold">
                    {getLabel("totalAmount")}:
                  </td>
                  <td className="border border-gray-300 p-1.5 text-right font-bold">
                    {Number(invoice.totalAmount).toFixed(2)} {invoice.currency}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : null}

        {/* Références et documents */}
        {(invoice.proformaInvoiceNumber || invoice.purchaseOrderNumber || invoice.exportDeclarationNumber || invoice.originCertificateNumber || invoice.conformityCertificateNumber || invoice.exportLicenseNumber || invoice.letterOfCreditNumber) ? (
          <div className="border border-gray-300 p-1.5 mb-2">
            <h3 className="font-bold text-sm mb-0.5 uppercase">{getLabel("references")}</h3>
            <div className="grid grid-cols-3 gap-2 text-sm">
              {invoice.proformaInvoiceNumber && (
                <div><strong>{getLabel("proforma")}:</strong> {invoice.proformaInvoiceNumber}</div>
              )}
              {invoice.purchaseOrderNumber && (
                <div><strong>{getLabel("po")}:</strong> {invoice.purchaseOrderNumber}</div>
              )}
              {invoice.exportDeclarationNumber && (
                <div><strong>{getLabel("exportDecl")}:</strong> {invoice.exportDeclarationNumber}</div>
              )}
              {invoice.originCertificateNumber && (
                <div><strong>{getLabel("originCert")}:</strong> {invoice.originCertificateNumber}</div>
              )}
              {invoice.conformityCertificateNumber && (
                <div><strong>{getLabel("conformityCert")}:</strong> {invoice.conformityCertificateNumber}</div>
              )}
              {invoice.exportLicenseNumber && (
                <div><strong>{getLabel("exportLicense")}:</strong> {invoice.exportLicenseNumber}</div>
              )}
              {invoice.letterOfCreditNumber && (
                <div><strong>{getLabel("letterOfCredit")}:</strong> {invoice.letterOfCreditNumber}</div>
              )}
            </div>
          </div>
        ) : null}

        {/* Conditions de paiement et informations bancaires côte à côte */}
        <div className="grid grid-cols-2 gap-2 mb-2">
          {invoice.paymentTerms && (
            <div className="border border-gray-300 p-1.5">
              <h3 className="font-bold text-sm mb-0.5 uppercase">{getLabel("paymentTerms")}</h3>
              <div className="text-sm">{invoice.paymentTerms}</div>
            </div>
          )}
          {bankingInfo && Object.keys(bankingInfo).length > 0 ? (
            <div className="border border-gray-300 p-1.5">
              <h3 className="font-bold text-sm mb-0.5 uppercase">{getLabel("bankDetails")}</h3>
              <div className="text-sm space-y-0">
                {bankingInfo.bankName && <div><strong>{getLabel("bankName")}:</strong> {bankingInfo.bankName}</div>}
                {bankingInfo.bankAddress && <div><strong>{getLabel("location")}:</strong> {bankingInfo.bankAddress}</div>}
                {bankingInfo.iban && <div><strong>IBAN:</strong> {bankingInfo.iban}</div>}
                {bankingInfo.swift && <div><strong>SWIFT/BIC:</strong> {bankingInfo.swift}</div>}
                {bankingInfo.accountNumber && <div><strong>{getLabel("accountNumber")}:</strong> {bankingInfo.accountNumber}</div>}
                {bankingInfo.currency && <div><strong>{getLabel("currency")}:</strong> {bankingInfo.currency}</div>}
              </div>
            </div>
          ) : null}
        </div>

        {/* Notes et Référence de paiement côte à côte */}
        <div className="grid grid-cols-2 gap-2 mb-2">
          {invoice.notes && (
            <div className="border border-gray-300 p-1.5">
              <h3 className="font-bold text-sm mb-0.5 uppercase">{getLabel("notes")}</h3>
              <div className="text-sm whitespace-pre-wrap">{invoice.notes}</div>
            </div>
          )}
          <div className="border border-gray-300 p-1.5">
            <div className="text-sm">
              <strong>{getLabel("paymentReference")}:</strong> {invoice.number}
            </div>
          </div>
        </div>

        {/* Pied de page */}
        <div className="invoice-footer mt-3">
          {exportData.companyName && (
            <div className="font-semibold mb-1 text-sm">{exportData.companyName}</div>
          )}
          <div className="text-xs mb-1">
            {exportData.address && <span>{exportData.address}</span>}
            {exportData.city && exportData.postalCode && (
              <span>, {exportData.postalCode} {exportData.city}</span>
            )}
            {exportData.country && <span>, {exportData.country}</span>}
          </div>
          <div className="text-xs mb-1">
            {exportData.phone && <span>Tel: {exportData.phone}</span>}
            {exportData.email && <span className="ml-3">Email: {exportData.email}</span>}
            {exportData.website && <span className="ml-3">Web: {exportData.website}</span>}
          </div>
          <div className="text-xs pt-1 border-t border-gray-300">
            {exportData.registrationNumber && <span>Reg. No: {exportData.registrationNumber}</span>}
            {exportData.dubaiLicense && <span className="ml-3">License: {exportData.dubaiLicense}</span>}
            {exportData.eori && <span className="ml-3">EORI: {exportData.eori}</span>}
            {exportData.vatNumber && <span className="ml-3">VAT: {exportData.vatNumber}</span>}
          </div>
        </div>
      </div>
    </div>
  )
}
