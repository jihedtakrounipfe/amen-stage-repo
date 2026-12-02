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
  const quote = await prisma.quote.findUnique({
    where: { id },
    select: { number: true },
  })
  return {
    title: `Devis ${quote?.number || id}`,
  }
}

export default async function QuotePrintPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("trading:devis:read")
  const { id } = await params

  const quote = await prisma.quote.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, name: true, email: true, clientData: true } },
      partner: { select: { id: true, name: true, type: true } },
    },
  })

  if (!quote) {
    return <div>Devis introuvable</div>
  }

  // Extraire les données du champ JSON items
  const itemsData = (quote.items as any) || {}
  const items = Array.isArray(itemsData.items) ? itemsData.items : []
  const quoteAdditionalData = itemsData.quoteAdditionalData || {}
  
  // Charger les settings Trading pour les informations exportateur (fallback)
  const { settings } = await getOrCreateSettings(BusinessUnit.TRADING)
  const tradingSettings = (settings.data as any) || {}

  // Fonction pour formater les dates selon la langue
  const quoteLanguage = quoteAdditionalData.quoteLanguage || "fr"
  const formatDate = (date: Date | string) => {
    const dateObj = typeof date === "string" ? new Date(date) : date
    const locale = quoteLanguage === "fr" ? "fr-FR" : quoteLanguage === "ar" ? "ar-SA" : "en-US"
    const options: Intl.DateTimeFormatOptions = { 
      year: "numeric", 
      month: "long", 
      day: "numeric" 
    }
    return dateObj.toLocaleDateString(locale, options)
  }

  const isBilingual = quoteLanguage === "bilingual"

  // Labels selon la langue
  const labels = {
    en: {
      quote: "QUOTE",
      quoteNumber: "Quote No.",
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
      accountNumber: "Account Number",
      currency: "Currency",
      paymentReference: "Payment Reference",
      incoterm: "Incoterm",
      loadingPort: "Loading Port",
      dischargePort: "Discharge Port",
      destination: "Destination",
      transportMode: "Transport Mode",
      references: "REFERENCES",
      quoteRef: "Quote Reference",
      po: "Purchase Order",
      exportDecl: "Export Declaration",
      originCert: "Origin Certificate",
      conformityCert: "Conformity Certificate",
      exportLicense: "Export License",
      letterOfCredit: "Letter of Credit",
      location: "Location",
    },
    fr: {
      quote: "DEVIS",
      quoteNumber: "N° Devis",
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
      accountNumber: "Numéro de compte",
      currency: "Devise",
      paymentReference: "Référence de paiement",
      location: "Localisation",
      incoterm: "Incoterm",
      loadingPort: "Port de chargement",
      dischargePort: "Port de déchargement",
      destination: "Destination",
      transportMode: "Mode de transport",
      references: "RÉFÉRENCES",
      quoteRef: "Référence devis",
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
    return quoteLanguage === "fr" ? labels.fr[key] : labels.en[key]
  }

  // Données exportateur depuis quoteAdditionalData ou settings (fallback)
  const exportDataFromQuote = quoteAdditionalData.exportData || {}
  const exportData = {
    companyName: exportDataFromQuote.companyName || resolveExportCompanyName(tradingSettings.exportCompanyName),
    address: exportDataFromQuote.address || tradingSettings.exportAddress || "",
    city: exportDataFromQuote.city || tradingSettings.exportCity || "",
    postalCode: exportDataFromQuote.postalCode || tradingSettings.exportPostalCode || "",
    country: exportDataFromQuote.country || tradingSettings.exportCountry || "",
    registrationNumber: exportDataFromQuote.registrationNumber || tradingSettings.exportRegistrationNumber || "",
    eori: exportDataFromQuote.eori || tradingSettings.exportEORI || "",
    vatNumber: exportDataFromQuote.vatNumber || tradingSettings.exportVATNumber || "",
    dubaiLicense: exportDataFromQuote.dubaiLicense || tradingSettings.exportDubaiLicense || "",
    phone: exportDataFromQuote.phone || tradingSettings.exportPhone || "",
    email: exportDataFromQuote.email || tradingSettings.exportEmail || "",
    website: exportDataFromQuote.website || tradingSettings.exportWebsite || "",
  }

  // Données importateur depuis quoteAdditionalData ou client.clientData (fallback)
  const importerDataFromQuote = quoteAdditionalData.importerData || {}
  const clientData = (quote.client.clientData as any) || {}
  const importerData = {
    companyName: importerDataFromQuote.companyName || clientData.companyName || quote.client.name || "",
    address: importerDataFromQuote.address || clientData.billingAddress || clientData.address || "",
    city: importerDataFromQuote.city || clientData.billingCity || clientData.city || "",
    postalCode: importerDataFromQuote.postalCode || clientData.billingPostalCode || clientData.postalCode || "",
    country: importerDataFromQuote.country || clientData.billingCountry || clientData.country || "",
    registrationNumber: importerDataFromQuote.registrationNumber || clientData.registrationNumber || "",
    eori: importerDataFromQuote.eori || clientData.eori || "",
    vatNumber: importerDataFromQuote.vatNumber || clientData.vatNumber || clientData.taxId || "",
    phone: importerDataFromQuote.phone || clientData.phone || "",
    email: importerDataFromQuote.email || quote.client.email || clientData.email || "",
  }

  // Informations bancaires depuis quoteAdditionalData ou settings (fallback)
  const bankingInfoFromQuote = quoteAdditionalData.bankingInfo || {}
  const bankingInfo = {
    bankName: bankingInfoFromQuote.bankName || tradingSettings.bankName || "",
    bankAddress: bankingInfoFromQuote.bankAddress || tradingSettings.bankAddress || "",
    iban: bankingInfoFromQuote.iban || tradingSettings.bankIBAN || "",
    swift: bankingInfoFromQuote.swift || tradingSettings.bankSWIFT || "",
    currency: bankingInfoFromQuote.currency || tradingSettings.bankAccountCurrency || quote.currency,
    accountNumber: bankingInfoFromQuote.accountNumber || tradingSettings.bankAccountNumber || "",
    paymentReference: bankingInfoFromQuote.paymentReference || quote.number,
  }

  // Conditions de paiement depuis quoteAdditionalData
  const paymentTerms = quoteAdditionalData.paymentTerms || quote.notes || ""

  return (
    <div className="quote-print-container">
      <div className="quote-content">
        {/* En-tête */}
        <div className="quote-header mb-2">
          <div className="flex justify-between items-start">
            <div className="flex-1">
              <h1 className="text-3xl font-bold mb-0.5">{getLabel("quote")}</h1>
              <div className="text-sm space-y-0">
                <div><strong>{getLabel("quoteNumber")}:</strong> {quote.number}</div>
                <div><strong>{getLabel("date")}:</strong> {formatDate(quote.issueDate)}</div>
                {quote.validUntil && (
                  <div><strong>Valide jusqu&apos;au:</strong> {formatDate(quote.validUntil)}</div>
                )}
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
        {(quoteAdditionalData.incoterm || quoteAdditionalData.loadingPort || quoteAdditionalData.dischargePort || quoteAdditionalData.transportMode) ? (
          <div className="border border-gray-300 p-1.5 mb-2">
            <h3 className="font-bold text-sm mb-0.5 uppercase">{getLabel("shippingInfo")}</h3>
            <div className="grid grid-cols-3 gap-2 text-sm">
              {quoteAdditionalData.incoterm && (
                <div>
                  <strong>{getLabel("incoterm")}:</strong> {getIncotermLabel(quoteAdditionalData.incoterm as any)}
                </div>
              )}
              {quoteAdditionalData.transportMode && (
                <div>
                  <strong>{getLabel("transportMode")}:</strong> {quoteAdditionalData.transportMode}
                </div>
              )}
              {quoteAdditionalData.loadingPort && (
                <div>
                  <strong>{getLabel("loadingPort")}:</strong> {quoteAdditionalData.loadingPort}
                </div>
              )}
              {quoteAdditionalData.dischargePort && (
                <div>
                  <strong>{getLabel("dischargePort")}:</strong> {quoteAdditionalData.dischargePort}
                </div>
              )}
              {quoteAdditionalData.destinationCountry && (
                <div>
                  <strong>{getLabel("destination")}:</strong> {quoteAdditionalData.destinationCountry}
                </div>
              )}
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
                        {(item.vin || item.chassisNumber || item.registrationNumber || item.mileage || item.weight || item.hsCode || item.countryOfOrigin) && (
                          <div className="text-xs mt-0 text-gray-600 space-y-0">
                            {item.vin && <div>VIN: {String(item.vin)}</div>}
                            {item.chassisNumber && <div>Chassis: {String(item.chassisNumber)}</div>}
                            {item.registrationNumber && <div>Reg: {String(item.registrationNumber)}</div>}
                            {item.mileage && <div>Mileage: {Number(item.mileage).toLocaleString()} km</div>}
                            {item.weight && <div>Weight: {Number(item.weight)} kg</div>}
                            {item.hsCode && <div>HS Code: {String(item.hsCode)}</div>}
                            {item.countryOfOrigin && <div>Origin: {String(item.countryOfOrigin)}</div>}
                            {item.originCertificate && <div>{getLabel("originCert")}: {String(item.originCertificate)}</div>}
                            {item.conformityCertificate && <div>{getLabel("conformityCert")}: {String(item.conformityCertificate)}</div>}
                            {item.nonGageCertificate && <div>Non-Gage Cert: {String(item.nonGageCertificate)}</div>}
                          </div>
                        )}
                      </td>
                      <td className="border border-gray-300 p-1.5 text-center">{quantity}</td>
                      <td className="border border-gray-300 p-1.5 text-right">{unitPrice.toFixed(2)} {quote.currency}</td>
                      <td className="border border-gray-300 p-1.5 text-right font-medium">
                        {total.toFixed(2)} {quote.currency}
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
                    {Number(quote.amount).toFixed(2)} {quote.currency}
                  </td>
                </tr>
                {quote.taxAmount && Number(quote.taxAmount) > 0 ? (
                  <tr>
                    <td colSpan={3} className="border border-gray-300 p-1.5 text-right">
                      {getLabel("tax")} ({Number(quote.taxRate || 0)}%):
                    </td>
                    <td className="border border-gray-300 p-1.5 text-right">
                      {Number(quote.taxAmount).toFixed(2)} {quote.currency}
                    </td>
                  </tr>
                ) : null}
                <tr className="bg-gray-100">
                  <td colSpan={3} className="border border-gray-300 p-1.5 text-right font-bold">
                    {getLabel("totalAmount")}:
                  </td>
                  <td className="border border-gray-300 p-1.5 text-right font-bold">
                    {Number(quote.totalAmount).toFixed(2)} {quote.currency}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : null}

        {/* Références et documents */}
        {(quoteAdditionalData.quoteReferenceNumber || quoteAdditionalData.purchaseOrderNumber || quoteAdditionalData.exportDeclarationNumber || quoteAdditionalData.originCertificateNumber || quoteAdditionalData.conformityCertificateNumber || quoteAdditionalData.exportLicenseNumber || quoteAdditionalData.letterOfCreditNumber) ? (
          <div className="border border-gray-300 p-1.5 mb-2">
            <h3 className="font-bold text-sm mb-0.5 uppercase">{getLabel("references")}</h3>
            <div className="grid grid-cols-3 gap-2 text-sm">
              {quoteAdditionalData.quoteReferenceNumber && (
                <div><strong>{getLabel("quoteRef")}:</strong> {quoteAdditionalData.quoteReferenceNumber}</div>
              )}
              {quoteAdditionalData.purchaseOrderNumber && (
                <div><strong>{getLabel("po")}:</strong> {quoteAdditionalData.purchaseOrderNumber}</div>
              )}
              {quoteAdditionalData.exportDeclarationNumber && (
                <div><strong>{getLabel("exportDecl")}:</strong> {quoteAdditionalData.exportDeclarationNumber}</div>
              )}
              {quoteAdditionalData.originCertificateNumber && (
                <div><strong>{getLabel("originCert")}:</strong> {quoteAdditionalData.originCertificateNumber}</div>
              )}
              {quoteAdditionalData.conformityCertificateNumber && (
                <div><strong>{getLabel("conformityCert")}:</strong> {quoteAdditionalData.conformityCertificateNumber}</div>
              )}
              {quoteAdditionalData.exportLicenseNumber && (
                <div><strong>{getLabel("exportLicense")}:</strong> {quoteAdditionalData.exportLicenseNumber}</div>
              )}
              {quoteAdditionalData.letterOfCreditNumber && (
                <div><strong>{getLabel("letterOfCredit")}:</strong> {quoteAdditionalData.letterOfCreditNumber}</div>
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
          {quote.notes && (
            <div className="border border-gray-300 p-1.5">
              <h3 className="font-bold text-sm mb-0.5 uppercase">{getLabel("notes")}</h3>
              <div className="text-sm whitespace-pre-wrap">{quote.notes}</div>
            </div>
          )}
          <div className="border border-gray-300 p-1.5">
            <div className="text-sm">
              <strong>{getLabel("paymentReference")}:</strong> {bankingInfo.paymentReference || quote.number}
            </div>
          </div>
        </div>

        {/* Pied de page */}
        <div className="quote-footer mt-2">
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
