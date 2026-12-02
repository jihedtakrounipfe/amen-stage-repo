import { resolveExportCompanyName } from "@/lib/brand"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { getIncotermLabel } from "@/lib/incoterms"
import type { Metadata } from "next"
import { getOrCreateSettings } from "@/app/actions/settings"
import { BusinessUnit } from "@prisma/client"
import "./print.css"

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const proforma = await prisma.proforma.findUnique({
    where: { id },
    select: { number: true },
  })
  return {
    title: `Proforma ${proforma?.number || id}`,
  }
}

export default async function ProformaPrintPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("trading:facturation:read")
  const { id } = await params

  const proforma = await prisma.proforma.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, name: true, email: true, clientData: true } },
      partner: { select: { id: true, name: true, type: true } },
    },
  })

  if (!proforma) {
    return <div>Proforma introuvable</div>
  }

  // Extraire les données du champ JSON items
  const itemsData = (proforma.items as any) || {}
  const items = Array.isArray(itemsData.items) ? itemsData.items : []
  const exportDataFromItems = itemsData.exportData || {}
  
  // Charger les settings Trading pour les informations exportateur (fallback)
  const { settings } = await getOrCreateSettings(BusinessUnit.TRADING)
  const tradingSettings = (settings.data as any) || {}

  // Fonction pour formater les dates selon la langue
  const proformaLanguage = exportDataFromItems.proformaLanguage || "fr"
  const formatDate = (date: Date | string) => {
    const dateObj = typeof date === "string" ? new Date(date) : date
    const locale = proformaLanguage === "fr" ? "fr-FR" : proformaLanguage === "ar" ? "ar-SA" : "en-US"
    const options: Intl.DateTimeFormatOptions = { 
      year: "numeric", 
      month: "long", 
      day: "numeric" 
    }
    return dateObj.toLocaleDateString(locale, options)
  }

  const formatDateShort = (date: Date | string) => {
    const dateObj = typeof date === "string" ? new Date(date) : date
    const locale = proformaLanguage === "fr" ? "fr-FR" : proformaLanguage === "ar" ? "ar-SA" : "en-US"
    const options: Intl.DateTimeFormatOptions = { 
      year: "numeric", 
      month: "short", 
      day: "numeric" 
    }
    return dateObj.toLocaleDateString(locale, options)
  }

  const isBilingual = proformaLanguage === "bilingual"

  // Labels selon la langue
  const labels = {
    en: {
      proforma: "PROFORMA INVOICE",
      proformaNumber: "Proforma No.",
      date: "Date",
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
      po: "Purchase Order",
      exportDecl: "Export Declaration",
      originCert: "Origin Certificate",
      conformityCert: "Conformity Certificate",
      exportLicense: "Export License",
      letterOfCredit: "Letter of Credit",
    },
    fr: {
      proforma: "PROFORMA",
      proformaNumber: "N° Proforma",
      date: "Date",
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
      location: "Localisation",
      accountNumber: "Numéro de compte",
      currency: "Devise",
      paymentReference: "Référence de paiement",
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
      po: "Bon de commande",
      exportDecl: "Déclaration d'export",
      originCert: "Certificat d'origine",
      conformityCert: "Certificat de conformité",
      exportLicense: "Licence d'export",
      letterOfCredit: "Lettre de crédit",
    },
  }

  const getLabel = (key: keyof typeof labels.en) => {
    if (isBilingual) {
      return `${labels.fr[key]} / ${labels.en[key]}`
    }
    return proformaLanguage === "fr" ? labels.fr[key] : labels.en[key]
  }

  // Données exportateur depuis exportDataFromItems ou settings (fallback)
  const exporterData = exportDataFromItems.exporterData || {}
  const exportData = {
    companyName: exporterData.companyName || resolveExportCompanyName(tradingSettings.exportCompanyName),
    address: exporterData.address || tradingSettings.exportAddress || "",
    city: exporterData.city || tradingSettings.exportCity || "",
    postalCode: exporterData.postalCode || tradingSettings.exportPostalCode || "",
    country: exporterData.country || tradingSettings.exportCountry || "",
    registrationNumber: exporterData.registrationNumber || tradingSettings.exportRegistrationNumber || "",
    eori: exporterData.eori || tradingSettings.exportEORI || "",
    vatNumber: exporterData.vatNumber || tradingSettings.exportVATNumber || "",
    dubaiLicense: exporterData.dubaiLicense || tradingSettings.exportDubaiLicense || "",
    phone: exporterData.phone || tradingSettings.exportPhone || "",
    email: exporterData.email || tradingSettings.exportEmail || "",
    website: exporterData.website || tradingSettings.exportWebsite || "",
  }

  // Données importateur depuis exportDataFromItems ou client.clientData (fallback)
  const importerDataFromExport = exportDataFromItems.importerData || {}
  const clientData = (proforma.client.clientData as any) || {}
  const importerData = {
    companyName: importerDataFromExport.companyName || clientData.companyName || proforma.client.name || "",
    address: importerDataFromExport.address || clientData.billingAddress || clientData.address || "",
    city: importerDataFromExport.city || clientData.billingCity || clientData.city || "",
    postalCode: importerDataFromExport.postalCode || clientData.billingPostalCode || clientData.postalCode || "",
    country: importerDataFromExport.country || clientData.billingCountry || clientData.country || "",
    registrationNumber: importerDataFromExport.registrationNumber || clientData.registrationNumber || "",
    eori: importerDataFromExport.eori || clientData.eori || "",
    vatNumber: importerDataFromExport.vatNumber || clientData.vatNumber || clientData.taxId || "",
    phone: importerDataFromExport.phone || clientData.phone || "",
    email: importerDataFromExport.email || proforma.client.email || clientData.email || "",
  }

  // Informations bancaires depuis exportDataFromItems ou settings (fallback)
  const bankingInfoFromExport = exportDataFromItems.bankingInfo || {}
  const bankingInfo = {
    bankName: bankingInfoFromExport.bankName || tradingSettings.bankName || "",
    bankAddress: bankingInfoFromExport.bankAddress || tradingSettings.bankAddress || "",
    iban: bankingInfoFromExport.iban || tradingSettings.bankIBAN || "",
    swift: bankingInfoFromExport.swift || tradingSettings.bankSWIFT || "",
    currency: bankingInfoFromExport.currency || tradingSettings.bankAccountCurrency || proforma.currency,
    accountNumber: bankingInfoFromExport.accountNumber || tradingSettings.bankAccountNumber || "",
    paymentReference: bankingInfoFromExport.paymentReference || proforma.number,
  }

  // Conditions de paiement depuis exportDataFromItems
  const paymentTerms = exportDataFromItems.paymentTerms || proforma.notes || ""

  return (
    <div className="proforma-print-container">
      <div className="proforma-content">
        {/* En-tête */}
        <div className="proforma-header mb-2">
          <div className="flex justify-between items-start">
            <div className="flex-1">
              <h1 className="text-3xl font-bold mb-0.5">{getLabel("proforma")}</h1>
              <div className="text-sm space-y-0">
                <div><strong>{getLabel("proformaNumber")}:</strong> {proforma.number}</div>
                <div><strong>{getLabel("date")}:</strong> {formatDate(proforma.issueDate)}</div>
              </div>
            </div>
            <div className="text-right">
              {exportData.companyName && (
                <div className="font-bold text-lg mb-0.5">{exportData.companyName}</div>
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
        {(exportDataFromItems.incoterm || exportDataFromItems.loadingPort || exportDataFromItems.dischargePort || exportDataFromItems.transportMode) ? (
          <div className="border border-gray-300 p-1.5 mb-2">
            <h3 className="font-bold text-sm mb-0.5 uppercase">{getLabel("shippingInfo")}</h3>
            <div className="grid grid-cols-3 gap-2 text-sm">
              {exportDataFromItems.incoterm && (
                <div>
                  <strong>{getLabel("incoterm")}:</strong> {getIncotermLabel(exportDataFromItems.incoterm as any)}
                </div>
              )}
              {exportDataFromItems.transportMode && (
                <div>
                  <strong>{getLabel("transportMode")}:</strong> {exportDataFromItems.transportMode}
                </div>
              )}
              {exportDataFromItems.loadingPort && (
                <div>
                  <strong>{getLabel("loadingPort")}:</strong> {exportDataFromItems.loadingPort}
                </div>
              )}
              {exportDataFromItems.dischargePort && (
                <div>
                  <strong>{getLabel("dischargePort")}:</strong> {exportDataFromItems.dischargePort}
                </div>
              )}
              {exportDataFromItems.destinationCountry && (
                <div>
                  <strong>{getLabel("destination")}:</strong> {exportDataFromItems.destinationCountry}
                </div>
              )}
              {exportDataFromItems.blNumber && (
                <div>
                  <strong>{getLabel("blNumber")}:</strong> {exportDataFromItems.blNumber}
                </div>
              )}
              {exportDataFromItems.blDate && (
                <div>
                  <strong>{getLabel("blDate")}:</strong> {formatDateShort(exportDataFromItems.blDate)}
                </div>
              )}
              {exportDataFromItems.carrierName && (
                <div>
                  <strong>{getLabel("carrier")}:</strong> {exportDataFromItems.carrierName}
                </div>
              )}
              {exportDataFromItems.containerNumber && (
                <div>
                  <strong>{getLabel("container")}:</strong> {exportDataFromItems.containerNumber}
                </div>
              )}
              {exportDataFromItems.expectedShipmentDate && (
                <div>
                  <strong>{getLabel("shipmentDate")}:</strong> {formatDateShort(exportDataFromItems.expectedShipmentDate)}
                </div>
              )}
              {exportDataFromItems.expectedArrivalDate && (
                <div>
                  <strong>{getLabel("arrivalDate")}:</strong> {formatDateShort(exportDataFromItems.expectedArrivalDate)}
                </div>
              )}
              {exportDataFromItems.insuranceValue != null && Number(exportDataFromItems.insuranceValue) > 0 ? (
                <div>
                  <strong>{getLabel("insurance")}:</strong> {Number(exportDataFromItems.insuranceValue).toFixed(2)} {proforma.currency}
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
                            {item.originCertificate && <div>Origin Cert: {String(item.originCertificate)}</div>}
                            {item.conformityCertificate && <div>Conformity Cert: {String(item.conformityCertificate)}</div>}
                            {item.nonGageCertificate && <div>Non-Gage Cert: {String(item.nonGageCertificate)}</div>}
                          </div>
                        )}
                      </td>
                      <td className="border border-gray-300 p-1.5 text-center">{quantity}</td>
                      <td className="border border-gray-300 p-1.5 text-right">{unitPrice.toFixed(2)} {proforma.currency}</td>
                      <td className="border border-gray-300 p-1.5 text-right font-medium">
                        {total.toFixed(2)} {proforma.currency}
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
                    {Number(proforma.amount).toFixed(2)} {proforma.currency}
                  </td>
                </tr>
                {proforma.taxAmount && Number(proforma.taxAmount) > 0 ? (
                  <tr>
                    <td colSpan={3} className="border border-gray-300 p-1.5 text-right">
                      {getLabel("tax")} ({Number(proforma.taxRate || 0)}%):
                    </td>
                    <td className="border border-gray-300 p-1.5 text-right">
                      {Number(proforma.taxAmount).toFixed(2)} {proforma.currency}
                    </td>
                  </tr>
                ) : null}
                <tr className="bg-gray-100">
                  <td colSpan={3} className="border border-gray-300 p-1.5 text-right font-bold">
                    {getLabel("totalAmount")}:
                  </td>
                  <td className="border border-gray-300 p-1.5 text-right font-bold">
                    {Number(proforma.totalAmount).toFixed(2)} {proforma.currency}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : null}

        {/* Références et documents */}
        {(exportDataFromItems.proformaInvoiceNumber || exportDataFromItems.purchaseOrderNumber || exportDataFromItems.exportDeclarationNumber || exportDataFromItems.originCertificateNumber || exportDataFromItems.conformityCertificateNumber || exportDataFromItems.exportLicenseNumber || exportDataFromItems.letterOfCreditNumber) ? (
          <div className="border border-gray-300 p-1.5 mb-2">
            <h3 className="font-bold text-sm mb-0.5 uppercase">{getLabel("references")}</h3>
            <div className="grid grid-cols-3 gap-2 text-sm">
              {exportDataFromItems.proformaInvoiceNumber && (
                <div><strong>{getLabel("proforma")}:</strong> {exportDataFromItems.proformaInvoiceNumber}</div>
              )}
              {exportDataFromItems.purchaseOrderNumber && (
                <div><strong>{getLabel("po")}:</strong> {exportDataFromItems.purchaseOrderNumber}</div>
              )}
              {exportDataFromItems.exportDeclarationNumber && (
                <div><strong>{getLabel("exportDecl")}:</strong> {exportDataFromItems.exportDeclarationNumber}</div>
              )}
              {exportDataFromItems.originCertificateNumber && (
                <div><strong>{getLabel("originCert")}:</strong> {exportDataFromItems.originCertificateNumber}</div>
              )}
              {exportDataFromItems.conformityCertificateNumber && (
                <div><strong>{getLabel("conformityCert")}:</strong> {exportDataFromItems.conformityCertificateNumber}</div>
              )}
              {exportDataFromItems.exportLicenseNumber && (
                <div><strong>{getLabel("exportLicense")}:</strong> {exportDataFromItems.exportLicenseNumber}</div>
              )}
              {exportDataFromItems.letterOfCreditNumber && (
                <div><strong>{getLabel("letterOfCredit")}:</strong> {exportDataFromItems.letterOfCreditNumber}</div>
              )}
            </div>
          </div>
        ) : null}

        {/* Conditions de paiement et informations bancaires côte à côte */}
        <div className="grid grid-cols-2 gap-2 mb-2">
          {paymentTerms && (
            <div className="border border-gray-300 p-1.5">
              <h3 className="font-bold text-sm mb-0.5 uppercase">{getLabel("paymentTerms")}</h3>
              <div className="text-sm">{paymentTerms}</div>
            </div>
          )}
          {bankingInfo && (bankingInfo.bankName || bankingInfo.iban) ? (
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
          {proforma.notes && (
            <div className="border border-gray-300 p-1.5">
              <h3 className="font-bold text-sm mb-0.5 uppercase">{getLabel("notes")}</h3>
              <div className="text-sm whitespace-pre-wrap">{proforma.notes}</div>
            </div>
          )}
          <div className="border border-gray-300 p-1.5">
            <div className="text-sm">
              <strong>{getLabel("paymentReference")}:</strong> {bankingInfo.paymentReference || proforma.number}
            </div>
          </div>
        </div>

        {/* Pied de page */}
        <div className="proforma-footer mt-2">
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
