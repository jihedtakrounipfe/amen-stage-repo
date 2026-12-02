"use client"

import { resolveExportCompanyName } from "@/lib/brand"

import { useState, useEffect } from "react"
import { useFormStatus } from "react-dom"
import { Combobox } from "@/components/ui/combobox"
import { EditableSelect } from "@/components/ui/editable-select"
import { Plus, Trash2, ExternalLink, Loader2 } from "lucide-react"
import { getIncotermOptions } from "@/lib/incoterms"
import { getPortOptions } from "@/lib/ports"
import { getCountryOptions } from "@/lib/countries"

interface Client {
  id: string
  name: string | null
  email: string
  clientData?: any
}

interface Partner {
  id: string
  name: string
  type: string
}

interface Vehicle {
  id: string
  brand: string
  model: string
  year: number | null
  price: number | null
  vin?: string | null
  chassisNumber?: string | null
  registrationNumber?: string | null
  countryOfOrigin?: string | null
  hsCode?: string | null
  weight?: number | null
  mileage?: number | null
}

interface InvoiceFormProps {
  clients: Client[]
  partners: Partner[]
  vehicles: Vehicle[]
  tradingSettings?: any
  initialData?: any // DonnÃ©es initiales pour l'Ã©dition
}

interface InvoiceItem {
  id: string
  description: string
  quantity: number
  unitPrice: number
  vehicleId?: string
  vin?: string
  chassisNumber?: string
  registrationNumber?: string
  mileage?: number
  weight?: number
  hsCode?: string
  countryOfOrigin?: string
  originCertificate?: string
  conformityCertificate?: string
  nonGageCertificate?: string
}

// Options prÃ©dÃ©finies pour les conditions de paiement
const defaultPaymentTerms = [
  { value: "net_30", label: "Net 30 jours" },
  { value: "net_60", label: "Net 60 jours" },
  { value: "net_90", label: "Net 90 jours" },
  { value: "due_on_receipt", label: "Ã€ rÃ©ception" },
  { value: "advance_30_70", label: "30% Ã  la commande, 70% Ã  la livraison" },
  { value: "advance_50_50", label: "50% Ã  la commande, 50% Ã  la livraison" },
  { value: "advance_70_30", label: "70% Ã  la commande, 30% Ã  la livraison" },
  { value: "letter_of_credit", label: "Lettre de crÃ©dit" },
  { value: "cash_on_delivery", label: "Paiement Ã  la livraison" },
  { value: "bank_transfer", label: "Virement bancaire" },
]

function SubmitButton({ initialData }: { initialData?: any }) {
  const { pending } = useFormStatus()
  
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-amen-primary via-amen-primary-dark to-amen-primary-light hover:from-amen-primary-dark hover:via-amen-primary hover:to-amen-primary-dark text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl hover:shadow-[rgba(62,78,111,0.35)] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {pending ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          Enregistrement...
        </>
      ) : (
        initialData ? "Mettre Ã  jour la facture" : "Créer la facture"
      )}
    </button>
  )
}

export function InvoiceForm({ clients, partners, vehicles, tradingSettings = {}, initialData }: InvoiceFormProps) {
  // Extraire les donnÃ©es de la facture si initialData existe
  const invoiceItems = Array.isArray(initialData?.items) ? initialData.items : []
  
  const [selectedClientId, setSelectedClientId] = useState<string>(initialData?.clientId || "")
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>(initialData?.partnerId || "")
  const [selectedSaleType, setSelectedSaleType] = useState<string>(initialData?.saleType || "TRIANGULAIRE")
  const [currency, setCurrency] = useState<string>(initialData?.currency || "USD")
  const [taxRate, setTaxRate] = useState<number>(initialData?.taxRate || 0)
  const [paymentTerms, setPaymentTerms] = useState<string>(initialData?.paymentTerms || "")
  const [invoiceLanguage, setInvoiceLanguage] = useState<string>(initialData?.invoiceLanguage || "en")
  const [items, setItems] = useState<InvoiceItem[]>(
    invoiceItems.length > 0
      ? invoiceItems.map((item: any, index: number) => ({
          id: String(index + 1),
          description: item.description || "",
          quantity: item.quantity || 1,
          unitPrice: item.unitPrice || 0,
          vehicleId: item.vehicleId,
          vin: item.vin,
          chassisNumber: item.chassisNumber,
          registrationNumber: item.registrationNumber,
          mileage: item.mileage,
          weight: item.weight,
          hsCode: item.hsCode,
          countryOfOrigin: item.countryOfOrigin,
          originCertificate: item.originCertificate,
          conformityCertificate: item.conformityCertificate,
          nonGageCertificate: item.nonGageCertificate,
        }))
      : [{ id: "1", description: "", quantity: 1, unitPrice: 0 }]
  )

  // Ã‰tats pour les informations d'export
  const [incoterm, setIncoterm] = useState<string>(initialData?.incoterm || "")
  const [loadingPort, setLoadingPort] = useState<string>(initialData?.loadingPort || "")
  const [dischargePort, setDischargePort] = useState<string>(initialData?.dischargePort || "")
  const [destinationCountry, setDestinationCountry] = useState<string>(initialData?.destinationCountry || "")
  const [transportMode, setTransportMode] = useState<string>(initialData?.transportMode || "")
  const [blNumber, setBlNumber] = useState<string>(initialData?.blNumber || "")
  const [blDate, setBlDate] = useState<string>(initialData?.blDate ? new Date(initialData.blDate).toISOString().split('T')[0] : "")
  const [carrierName, setCarrierName] = useState<string>(initialData?.carrierName || "")
  const [containerNumber, setContainerNumber] = useState<string>(initialData?.containerNumber || "")
  const [expectedShipmentDate, setExpectedShipmentDate] = useState<string>(initialData?.expectedShipmentDate ? new Date(initialData.expectedShipmentDate).toISOString().split('T')[0] : "")
  const [expectedArrivalDate, setExpectedArrivalDate] = useState<string>(initialData?.expectedArrivalDate ? new Date(initialData.expectedArrivalDate).toISOString().split('T')[0] : "")

  // Ã‰tats pour les rÃ©fÃ©rences
  const [proformaInvoiceNumber, setProformaInvoiceNumber] = useState<string>(initialData?.proformaInvoiceNumber || "")
  const [purchaseOrderNumber, setPurchaseOrderNumber] = useState<string>(initialData?.purchaseOrderNumber || "")
  const [exportDeclarationNumber, setExportDeclarationNumber] = useState<string>(initialData?.exportDeclarationNumber || "")
  const [originCertificateNumber, setOriginCertificateNumber] = useState<string>(initialData?.originCertificateNumber || "")
  const [conformityCertificateNumber, setConformityCertificateNumber] = useState<string>(initialData?.conformityCertificateNumber || "")
  const [exportLicenseNumber, setExportLicenseNumber] = useState<string>(initialData?.exportLicenseNumber || "")
  const [letterOfCreditNumber, setLetterOfCreditNumber] = useState<string>(initialData?.letterOfCreditNumber || "")

  // Ã‰tats pour exportateur (chargÃ©s depuis settings ou initialData, modifiables)
  const exportDataFromInvoice = (initialData?.exportData as any) || {}
  const [exporterData, setExporterData] = useState({
    companyName: exportDataFromInvoice.companyName || resolveExportCompanyName(tradingSettings.exportCompanyName),
    address: exportDataFromInvoice.address || tradingSettings.exportAddress || "",
    city: exportDataFromInvoice.city || tradingSettings.exportCity || "",
    postalCode: exportDataFromInvoice.postalCode || tradingSettings.exportPostalCode || "",
    country: exportDataFromInvoice.country || tradingSettings.exportCountry || "",
    registrationNumber: exportDataFromInvoice.registrationNumber || tradingSettings.exportRegistrationNumber || "",
    eori: exportDataFromInvoice.eori || tradingSettings.exportEORI || "",
    vatNumber: exportDataFromInvoice.vatNumber || tradingSettings.exportVATNumber || "",
    dubaiLicense: exportDataFromInvoice.dubaiLicense || tradingSettings.exportDubaiLicense || "",
    phone: exportDataFromInvoice.phone || tradingSettings.exportPhone || "",
    email: exportDataFromInvoice.email || tradingSettings.exportEmail || "",
    website: exportDataFromInvoice.website || tradingSettings.exportWebsite || "",
  })

  // Ã‰tats pour importateur (chargÃ©s depuis client ou initialData, modifiables)
  const importerDataFromInvoice = (initialData?.importerData as any) || {}
  const [importerData, setImporterData] = useState({
    companyName: importerDataFromInvoice.companyName || "",
    address: importerDataFromInvoice.address || "",
    city: importerDataFromInvoice.city || "",
    postalCode: importerDataFromInvoice.postalCode || "",
    country: importerDataFromInvoice.country || "",
    registrationNumber: importerDataFromInvoice.registrationNumber || "",
    eori: importerDataFromInvoice.eori || "",
    vatNumber: importerDataFromInvoice.vatNumber || "",
    phone: importerDataFromInvoice.phone || "",
    email: importerDataFromInvoice.email || "",
  })

  // Ã‰tats pour informations bancaires (chargÃ©es depuis settings ou initialData, modifiables)
  const bankingInfoFromInvoice = (initialData?.bankingInfo as any) || {}
  const [bankingInfo, setBankingInfo] = useState({
    bankName: bankingInfoFromInvoice.bankName || tradingSettings.bankName || "",
    bankAddress: bankingInfoFromInvoice.bankAddress || tradingSettings.bankAddress || "",
    iban: bankingInfoFromInvoice.iban || tradingSettings.bankIBAN || "",
    swift: bankingInfoFromInvoice.swift || tradingSettings.bankSWIFT || "",
    currency: bankingInfoFromInvoice.currency || tradingSettings.bankAccountCurrency || "TND",
    accountNumber: bankingInfoFromInvoice.accountNumber || "",
    paymentReference: bankingInfoFromInvoice.paymentReference || "",
  })

  // Ã‰tats pour assurance
  const [insuranceValue, setInsuranceValue] = useState<number>(initialData?.insuranceValue || 0)
  const [insuranceType, setInsuranceType] = useState<string>(initialData?.insuranceType || "")
  
  // Ã‰tat pour notes
  const [notes, setNotes] = useState<string>(initialData?.notes || "")
  
  // Ã‰tat pour issueDate
  const [issueDate, setIssueDate] = useState<string>(initialData?.issueDate ? new Date(initialData.issueDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0])
  
  // Ã‰tat pour dueDate
  const [dueDate, setDueDate] = useState<string>(initialData?.dueDate ? new Date(initialData.dueDate).toISOString().split('T')[0] : "")

  // Charger les donnÃ©es du client sÃ©lectionnÃ©
  useEffect(() => {
    if (selectedClientId) {
      const client = clients.find((c) => c.id === selectedClientId)
      if (client) {
        const clientData = (client.clientData as any) || {}
        
        // PrÃ©-remplir les informations importateur depuis le client
        setImporterData((prev) => ({
          ...prev,
          companyName: clientData.companyName || client.name || "",
          email: client.email || clientData.email || "",
          address: clientData.address || clientData.billingAddress || "",
          city: clientData.city || clientData.billingCity || "",
          postalCode: clientData.postalCode || clientData.billingPostalCode || "",
          country: clientData.country || clientData.billingCountry || "",
          phone: clientData.phone || "",
          registrationNumber: clientData.registrationNumber || "",
          eori: clientData.eori || "",
          vatNumber: clientData.taxId || clientData.vatNumber || "",
        }))

        // PrÃ©-remplir les informations bancaires du client si disponibles
        if (clientData.bankingInfo) {
          setBankingInfo((prev) => ({
            ...prev,
            bankName: clientData.bankingInfo.bankName || prev.bankName,
            bankAddress: clientData.bankingInfo.bankAddress || prev.bankAddress,
            iban: clientData.bankingInfo.iban || prev.iban,
            swift: clientData.bankingInfo.swift || prev.swift,
            currency: clientData.bankingInfo.currency || prev.currency,
            accountNumber: clientData.bankingInfo.accountNumber || prev.accountNumber,
          }))
        }
      }
    }
  }, [selectedClientId, clients])

  // DÃ©tection automatique de la langue selon le pays de destination
  useEffect(() => {
    if (destinationCountry) {
      const country = destinationCountry.toLowerCase()
      // Pays francophones
      if (["france", "belgique", "suisse", "tunisie", "maroc", "algÃ©rie", "sÃ©nÃ©gal", "cÃ´te d'ivoire", "cameroun", "madagascar", "congo"].some(c => country.includes(c))) {
        setInvoiceLanguage("fr")
      }
      // Pays arabophones
      else if (["Ã©gypte", "arabie saoudite", "Ã©mirats arabes unis", "jordanie", "liban", "syrie", "irak", "yÃ©men", "qatar", "koweÃ¯t", "bahreÃ¯n", "oman"].some(c => country.includes(c))) {
        setInvoiceLanguage("ar")
      }
      // Autres pays (anglais par dÃ©faut)
      else {
        setInvoiceLanguage("en")
      }
    }
  }, [destinationCountry])

  // Calculer la valeur d'assurance par dÃ©faut
  useEffect(() => {
    const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)
    const tax = subtotal * (taxRate / 100)
    const total = subtotal + tax
    if (insuranceValue === 0 || insuranceValue < total) {
      setInsuranceValue(total)
    }
  }, [items, taxRate, insuranceValue])

  const incotermOptions = getIncotermOptions().map((opt) => ({
    value: opt.value,
    label: opt.label,
    searchText: `${opt.label} ${opt.description}`,
  }))

  const portOptions = getPortOptions()
  const countryOptions = getCountryOptions()

  const clientOptions = clients.map((client) => ({
    value: client.id,
    label: client.name || client.email,
    searchText: `${client.name || ""} ${client.email}`.trim(),
  }))

  const partnerOptions = [
    { value: "", label: "Aucun", searchText: "Aucun" },
    ...partners.map((partner) => ({
      value: partner.id,
      label: `${partner.name} (${partner.type})`,
      searchText: `${partner.name} ${partner.type}`,
    })),
  ]

  const vehicleOptions = [
    { value: "", label: "Aucun", searchText: "Aucun" },
    ...vehicles.map((vehicle) => ({
      value: vehicle.id,
      label: `${vehicle.brand} ${vehicle.model} ${vehicle.year || ""}`.trim(),
      searchText: `${vehicle.brand} ${vehicle.model} ${vehicle.year || ""}`.trim(),
    })),
  ]

  const addItem = () => {
    setItems([
      ...items,
      {
        id: Date.now().toString(),
        description: "",
        quantity: 1,
        unitPrice: 0,
      },
    ])
  }

  const removeItem = (id: string) => {
    if (items.length > 1) {
      setItems(items.filter((item) => item.id !== id))
    }
  }

  const updateItem = (id: string, field: keyof InvoiceItem, value: string | number | undefined) => {
    setItems(
      items.map((item) => {
        if (item.id === id) {
          const updated = { ...item, [field]: value }
          if (field === "quantity" || field === "unitPrice") {
            updated.unitPrice = Number(updated.unitPrice) || 0
            updated.quantity = Number(updated.quantity) || 1
          }
          // Si un vÃ©hicule est sÃ©lectionnÃ©, charger ses informations
          if (field === "vehicleId" && value) {
            const vehicle = vehicles.find((v) => v.id === value)
            if (vehicle) {
              updated.vin = vehicle.vin || ""
              updated.chassisNumber = vehicle.chassisNumber || ""
              updated.registrationNumber = vehicle.registrationNumber || ""
              updated.mileage = vehicle.mileage || undefined
              updated.weight = vehicle.weight || undefined
              updated.hsCode = vehicle.hsCode || "8703"
              updated.countryOfOrigin = vehicle.countryOfOrigin || ""
            }
          }
          return updated
        }
        return item
      })
    )
  }

  const calculateSubtotal = () => {
    return items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)
  }

  const calculateTax = () => {
    return calculateSubtotal() * (taxRate / 100)
  }

  const calculateTotal = () => {
    return calculateSubtotal() + calculateTax()
  }

  return (
    <div className="space-y-6">
      {/* Champs cachÃ©s pour le formulaire */}
      <input type="hidden" name="clientId" value={selectedClientId} />
      {selectedPartnerId && <input type="hidden" name="partnerId" value={selectedPartnerId} />}
      <input type="hidden" name="saleType" value={selectedSaleType} />
      <input type="hidden" name="currency" value={currency} />
      <input type="hidden" name="taxRate" value={taxRate.toString()} />
      <input type="hidden" name="paymentTerms" value={paymentTerms} />
      <input type="hidden" name="invoiceLanguage" value={invoiceLanguage} />
      <input type="hidden" name="incoterm" value={incoterm} />
      <input type="hidden" name="loadingPort" value={loadingPort} />
      <input type="hidden" name="dischargePort" value={dischargePort} />
      <input type="hidden" name="destinationCountry" value={destinationCountry} />
      <input type="hidden" name="transportMode" value={transportMode} />
      <input type="hidden" name="blNumber" value={blNumber} />
      <input type="hidden" name="blDate" value={blDate} />
      <input type="hidden" name="carrierName" value={carrierName} />
      <input type="hidden" name="containerNumber" value={containerNumber} />
      <input type="hidden" name="expectedShipmentDate" value={expectedShipmentDate} />
      <input type="hidden" name="expectedArrivalDate" value={expectedArrivalDate} />
      <input type="hidden" name="proformaInvoiceNumber" value={proformaInvoiceNumber} />
      <input type="hidden" name="purchaseOrderNumber" value={purchaseOrderNumber} />
      <input type="hidden" name="exportDeclarationNumber" value={exportDeclarationNumber} />
      <input type="hidden" name="originCertificateNumber" value={originCertificateNumber} />
      <input type="hidden" name="conformityCertificateNumber" value={conformityCertificateNumber} />
      <input type="hidden" name="exportLicenseNumber" value={exportLicenseNumber} />
      <input type="hidden" name="letterOfCreditNumber" value={letterOfCreditNumber} />
      <input type="hidden" name="insuranceValue" value={insuranceValue.toString()} />
      <input type="hidden" name="insuranceType" value={insuranceType} />
      <input type="hidden" name="exportData" value={JSON.stringify(exporterData)} />
      <input type="hidden" name="importerData" value={JSON.stringify(importerData)} />
      <input type="hidden" name="bankingInfo" value={JSON.stringify(bankingInfo)} />

      {/* En-tête de la facture */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">En-tête de la facture</h2>
        </div>
        <div className="p-6">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Client <span className="text-red-500">*</span>
                </label>
                <a
                  href="/admin/trading/clients/new"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-amen-primary dark:text-amen-primary-light hover:underline flex items-center gap-1"
                >
                  <ExternalLink className="h-3 w-3" />
                  Nouveau client
                </a>
              </div>
              <Combobox
                name="clientId"
                options={clientOptions}
                value={selectedClientId}
                onValueChange={setSelectedClientId}
                placeholder="SÃ©lectionner un client"
                searchPlaceholder="Rechercher un client..."
                required
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Partenaire (optionnel)
              </label>
              <Combobox
                name="partnerId"
                options={partnerOptions}
                value={selectedPartnerId}
                onValueChange={setSelectedPartnerId}
                placeholder="SÃ©lectionner un partenaire"
                searchPlaceholder="Rechercher un partenaire..."
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Type de vente
              </label>
              <select
                name="saleType"
                value={selectedSaleType}
                onChange={(e) => setSelectedSaleType(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              >
                <option value="DIRECTE">Vente directe</option>
                <option value="TRIANGULAIRE">Trading triangulaire</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Devise
              </label>
              <select
                name="currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              >
                <option value="TND">TND</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Langue de la facture
                {destinationCountry && (
                  <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400">
                    (DÃ©tectÃ©e automatiquement)
                  </span>
                )}
              </label>
              <select
                name="invoiceLanguage"
                value={invoiceLanguage}
                onChange={(e) => setInvoiceLanguage(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              >
                <option value="en">English (RecommandÃ© pour export)</option>
                <option value="fr">FranÃ§ais</option>
                <option value="bilingual">Bilingue (FranÃ§ais / English)</option>
                <option value="ar">Ø§Ù„Ø¹Ø±Ø¨ÙŠØ© (Arabe)</option>
              </select>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {destinationCountry 
                  ? `Langue dÃ©tectÃ©e selon le pays de destination (${destinationCountry}). Vous pouvez la modifier si nÃ©cessaire.`
                  : "La langue choisie sera utilisÃ©e pour gÃ©nÃ©rer le PDF de la facture. Elle sera dÃ©tectÃ©e automatiquement selon le pays de destination."
                }
              </p>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Date d&apos;Ã©mission <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                name="issueDate"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Date d&apos;Ã©chÃ©ance
              </label>
              <input
                type="date"
                name="dueDate"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Taux de taxe (%) <span className="text-xs text-slate-500">(0% par dÃ©faut pour export zone franche Dubai)</span>
              </label>
              <input
                type="number"
                step="0.01"
                name="taxRate"
                value={taxRate}
                onChange={(e) => setTaxRate(parseFloat(e.target.value) || 0)}
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Corps de la facture - Articles */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4 flex justify-between items-center">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Articles</h2>
          <button
            type="button"
            onClick={addItem}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-amen-primary dark:text-amen-primary-light bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 rounded-lg transition-colors"
          >
            <Plus className="h-4 w-4" />
            Ajouter un article
          </button>
        </div>
        <div className="p-6">
          <div className="space-y-4">
            {items.map((item, index) => (
              <div key={item.id} className="grid gap-4 md:grid-cols-12 items-start p-4 border border-slate-200 dark:border-slate-700 rounded-lg">
                <div className="md:col-span-5 space-y-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Description <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name={`items[${index}][description]`}
                    value={item.description}
                    onChange={(e) => updateItem(item.id, "description", e.target.value)}
                    placeholder="Description de l'article"
                    required
                    className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  />
                </div>
                <div className="md:col-span-3 space-y-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    VÃ©hicule (optionnel)
                  </label>
                  <div className="relative">
                    <Combobox
                      options={vehicleOptions}
                      value={item.vehicleId || ""}
                      onValueChange={(value) => updateItem(item.id, "vehicleId", value || undefined)}
                      placeholder="SÃ©lectionner un vÃ©hicule"
                      searchPlaceholder="Rechercher un vÃ©hicule..."
                    />
                    <input
                      type="hidden"
                      name={`items[${index}][vehicleId]`}
                      value={item.vehicleId || ""}
                    />
                  </div>
                </div>
                {item.vehicleId && (
                  <>
                    <div className="md:col-span-12 grid gap-4 md:grid-cols-6 mt-2 pt-4 border-t border-slate-200 dark:border-slate-700">
                      <div className="space-y-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                          VIN <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          name={`items[${index}][vin]`}
                          value={item.vin || ""}
                          onChange={(e) => updateItem(item.id, "vin", e.target.value)}
                          placeholder="VIN"
                          required
                          className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                          NumÃ©ro de chÃ¢ssis
                        </label>
                        <input
                          type="text"
                          name={`items[${index}][chassisNumber]`}
                          value={item.chassisNumber || ""}
                          onChange={(e) => updateItem(item.id, "chassisNumber", e.target.value)}
                          placeholder="ChÃ¢ssis"
                          className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                          Immatriculation
                        </label>
                        <input
                          type="text"
                          name={`items[${index}][registrationNumber]`}
                          value={item.registrationNumber || ""}
                          onChange={(e) => updateItem(item.id, "registrationNumber", e.target.value)}
                          placeholder="Immatriculation"
                          className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                          KilomÃ©trage
                        </label>
                        <input
                          type="number"
                          name={`items[${index}][mileage]`}
                          value={item.mileage || ""}
                          onChange={(e) => updateItem(item.id, "mileage", e.target.value ? Number(e.target.value) : undefined)}
                          placeholder="km"
                          className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                          Poids (kg)
                        </label>
                        <input
                          type="number"
                          name={`items[${index}][weight]`}
                          step="0.01"
                          value={item.weight || ""}
                          onChange={(e) => updateItem(item.id, "weight", e.target.value ? Number(e.target.value) : undefined)}
                          placeholder="Poids"
                          className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                          Code HS
                        </label>
                        <input
                          type="text"
                          name={`items[${index}][hsCode]`}
                          value={item.hsCode || "8703"}
                          onChange={(e) => updateItem(item.id, "hsCode", e.target.value)}
                          placeholder="8703"
                          className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                        />
                      </div>
                      <div className="md:col-span-3 space-y-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                          Pays d&apos;origine
                        </label>
                        <div className="relative">
                          <Combobox
                            options={countryOptions}
                            value={item.countryOfOrigin || ""}
                            onValueChange={(value) => updateItem(item.id, "countryOfOrigin", value)}
                            placeholder="Pays d'origine"
                            searchPlaceholder="Rechercher un pays..."
                          />
                          <input type="hidden" name={`items[${index}][countryOfOrigin]`} value={item.countryOfOrigin || ""} />
                        </div>
                      </div>
                      <div className="md:col-span-3 space-y-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                          Certificat d&apos;origine
                        </label>
                        <input
                          type="text"
                          name={`items[${index}][originCertificate]`}
                          value={item.originCertificate || ""}
                          onChange={(e) => updateItem(item.id, "originCertificate", e.target.value)}
                          placeholder="RÃ©fÃ©rence certificat"
                          className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                        />
                      </div>
                      <div className="md:col-span-3 space-y-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                          Certificat de conformitÃ©
                        </label>
                        <input
                          type="text"
                          name={`items[${index}][conformityCertificate]`}
                          value={item.conformityCertificate || ""}
                          onChange={(e) => updateItem(item.id, "conformityCertificate", e.target.value)}
                          placeholder="RÃ©fÃ©rence certificat"
                          className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                        />
                      </div>
                      <div className="md:col-span-3 space-y-2">
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                          Certificat de non-gage (optionnel)
                        </label>
                        <input
                          type="text"
                          name={`items[${index}][nonGageCertificate]`}
                          value={item.nonGageCertificate || ""}
                          onChange={(e) => updateItem(item.id, "nonGageCertificate", e.target.value)}
                          placeholder="RÃ©fÃ©rence certificat"
                          className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                        />
                      </div>
                    </div>
                  </>
                )}
                <div className="md:col-span-2 space-y-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    QuantitÃ©
                  </label>
                  <input
                    type="number"
                    name={`items[${index}][quantity]`}
                    min="1"
                    step="1"
                    value={item.quantity}
                    onChange={(e) => updateItem(item.id, "quantity", e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  />
                </div>
                <div className="md:col-span-2 space-y-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Prix unitaire
                  </label>
                  <input
                    type="number"
                    name={`items[${index}][unitPrice]`}
                    step="0.01"
                    min="0"
                    value={item.unitPrice}
                    onChange={(e) => updateItem(item.id, "unitPrice", e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                  />
                </div>
                <div className="md:col-span-1 flex items-end">
                  <div className="w-full">
                    <div className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                      Total
                    </div>
                    <div className="h-10 flex items-center text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {(item.quantity * item.unitPrice).toFixed(2)} {currency}
                    </div>
                  </div>
                </div>
                <div className="md:col-span-1 flex items-end justify-end">
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Totaux */}
          <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-700">
            <div className="flex justify-end">
              <div className="w-full max-w-md space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600 dark:text-slate-400">Sous-total HT</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {calculateSubtotal().toFixed(2)} {currency}
                  </span>
                </div>
                {taxRate > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-600 dark:text-slate-400">
                      Taxe ({taxRate}%)
                    </span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {calculateTax().toFixed(2)} {currency}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Total TTC
                  </span>
                  <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {calculateTotal().toFixed(2)} {currency}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Informations d'export */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Informations d&apos;export</h2>
        </div>
        <div className="p-6">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Incoterms
              </label>
              <Combobox
                options={incotermOptions}
                value={incoterm}
                onValueChange={setIncoterm}
                placeholder="SÃ©lectionner un Incoterm"
                searchPlaceholder="Rechercher un Incoterm..."
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Mode de transport
              </label>
              <select
                value={transportMode}
                onChange={(e) => setTransportMode(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              >
                <option value="">SÃ©lectionner</option>
                <option value="RORO">RORO (Roll-on/Roll-off)</option>
                <option value="Container FCL">Conteneur FCL (Full Container Load)</option>
                <option value="Container LCL">Conteneur LCL (Less than Container Load)</option>
                <option value="Road">Route</option>
                <option value="Air">AÃ©rien</option>
                <option value="Rail">Ferroviaire</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Port de chargement
              </label>
              <Combobox
                options={portOptions}
                value={loadingPort}
                onValueChange={setLoadingPort}
                placeholder="SÃ©lectionner un port"
                searchPlaceholder="Rechercher un port..."
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Port de dÃ©chargement
              </label>
              <Combobox
                options={portOptions}
                value={dischargePort}
                onValueChange={setDischargePort}
                placeholder="SÃ©lectionner un port"
                searchPlaceholder="Rechercher un port..."
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Pays de destination finale
              </label>
              <Combobox
                options={countryOptions}
                value={destinationCountry}
                onValueChange={setDestinationCountry}
                placeholder="SÃ©lectionner un pays"
                searchPlaceholder="Rechercher un pays..."
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                NumÃ©ro B/L (Bill of Lading)
              </label>
              <input
                type="text"
                value={blNumber}
                onChange={(e) => setBlNumber(e.target.value)}
                placeholder="NumÃ©ro B/L"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Date B/L
              </label>
              <input
                type="date"
                value={blDate}
                onChange={(e) => setBlDate(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Nom du transporteur
              </label>
              <input
                type="text"
                value={carrierName}
                onChange={(e) => setCarrierName(e.target.value)}
                placeholder="Nom du transporteur"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                NumÃ©ro de conteneur (optionnel)
              </label>
              <input
                type="text"
                value={containerNumber}
                onChange={(e) => setContainerNumber(e.target.value)}
                placeholder="NumÃ©ro de conteneur"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Date expÃ©dition prÃ©vue
              </label>
              <input
                type="date"
                value={expectedShipmentDate}
                onChange={(e) => setExpectedShipmentDate(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Date arrivÃ©e prÃ©vue
              </label>
              <input
                type="date"
                value={expectedArrivalDate}
                onChange={(e) => setExpectedArrivalDate(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Informations exportateur */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Informations exportateur</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">ChargÃ©es depuis les paramÃ¨tres, modifiables pour cette facture</p>
        </div>
        <div className="p-6">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Nom entreprise
              </label>
              <input
                type="text"
                value={exporterData.companyName}
                onChange={(e) => setExporterData({ ...exporterData, companyName: e.target.value })}
                placeholder="Nom de l'entreprise"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Adresse
              </label>
              <input
                type="text"
                value={exporterData.address}
                onChange={(e) => setExporterData({ ...exporterData, address: e.target.value })}
                placeholder="Adresse complÃ¨te"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Ville
              </label>
              <input
                type="text"
                value={exporterData.city}
                onChange={(e) => setExporterData({ ...exporterData, city: e.target.value })}
                placeholder="Ville"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Code postal
              </label>
              <input
                type="text"
                value={exporterData.postalCode}
                onChange={(e) => setExporterData({ ...exporterData, postalCode: e.target.value })}
                placeholder="Code postal"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Pays
              </label>
              <Combobox
                options={countryOptions}
                value={exporterData.country}
                onValueChange={(value) => setExporterData({ ...exporterData, country: value })}
                placeholder="SÃ©lectionner un pays"
                searchPlaceholder="Rechercher un pays..."
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                NumÃ©ro d&apos;enregistrement
              </label>
              <input
                type="text"
                value={exporterData.registrationNumber}
                onChange={(e) => setExporterData({ ...exporterData, registrationNumber: e.target.value })}
                placeholder="NumÃ©ro d'enregistrement"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                NumÃ©ro EORI
              </label>
              <input
                type="text"
                value={exporterData.eori}
                onChange={(e) => setExporterData({ ...exporterData, eori: e.target.value })}
                placeholder="EORI"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                NumÃ©ro TVA
              </label>
              <input
                type="text"
                value={exporterData.vatNumber}
                onChange={(e) => setExporterData({ ...exporterData, vatNumber: e.target.value })}
                placeholder="TVA"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Licence zone franche Dubai
              </label>
              <input
                type="text"
                value={exporterData.dubaiLicense}
                onChange={(e) => setExporterData({ ...exporterData, dubaiLicense: e.target.value })}
                placeholder="Licence Dubai"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                TÃ©lÃ©phone
              </label>
              <input
                type="tel"
                value={exporterData.phone}
                onChange={(e) => setExporterData({ ...exporterData, phone: e.target.value })}
                placeholder="TÃ©lÃ©phone"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Email
              </label>
              <input
                type="email"
                value={exporterData.email}
                onChange={(e) => setExporterData({ ...exporterData, email: e.target.value })}
                placeholder="Email"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Site web
              </label>
              <input
                type="url"
                value={exporterData.website}
                onChange={(e) => setExporterData({ ...exporterData, website: e.target.value })}
                placeholder="Site web"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Informations importateur */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Informations importateur</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">ChargÃ©es depuis le client sÃ©lectionnÃ©, modifiables pour cette facture</p>
        </div>
        <div className="p-6">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Nom entreprise
              </label>
              <input
                type="text"
                value={importerData.companyName}
                onChange={(e) => setImporterData({ ...importerData, companyName: e.target.value })}
                placeholder="Nom de l'entreprise"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Adresse
              </label>
              <input
                type="text"
                value={importerData.address}
                onChange={(e) => setImporterData({ ...importerData, address: e.target.value })}
                placeholder="Adresse complÃ¨te"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Ville
              </label>
              <input
                type="text"
                value={importerData.city}
                onChange={(e) => setImporterData({ ...importerData, city: e.target.value })}
                placeholder="Ville"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Code postal
              </label>
              <input
                type="text"
                value={importerData.postalCode}
                onChange={(e) => setImporterData({ ...importerData, postalCode: e.target.value })}
                placeholder="Code postal"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Pays
              </label>
              <Combobox
                options={countryOptions}
                value={importerData.country}
                onValueChange={(value) => setImporterData({ ...importerData, country: value })}
                placeholder="SÃ©lectionner un pays"
                searchPlaceholder="Rechercher un pays..."
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                NumÃ©ro d&apos;enregistrement
              </label>
              <input
                type="text"
                value={importerData.registrationNumber}
                onChange={(e) => setImporterData({ ...importerData, registrationNumber: e.target.value })}
                placeholder="NumÃ©ro d'enregistrement"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                NumÃ©ro EORI
              </label>
              <input
                type="text"
                value={importerData.eori}
                onChange={(e) => setImporterData({ ...importerData, eori: e.target.value })}
                placeholder="EORI"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                NumÃ©ro TVA
              </label>
              <input
                type="text"
                value={importerData.vatNumber}
                onChange={(e) => setImporterData({ ...importerData, vatNumber: e.target.value })}
                placeholder="TVA"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                TÃ©lÃ©phone
              </label>
              <input
                type="tel"
                value={importerData.phone}
                onChange={(e) => setImporterData({ ...importerData, phone: e.target.value })}
                placeholder="TÃ©lÃ©phone"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Email
              </label>
              <input
                type="email"
                value={importerData.email}
                onChange={(e) => setImporterData({ ...importerData, email: e.target.value })}
                placeholder="Email"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* RÃ©fÃ©rences et documents */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">RÃ©fÃ©rences et documents</h2>
        </div>
        <div className="p-6">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                NumÃ©ro facture proforma
              </label>
              <input
                type="text"
                value={proformaInvoiceNumber}
                onChange={(e) => setProformaInvoiceNumber(e.target.value)}
                placeholder="RÃ©fÃ©rence facture proforma"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                NumÃ©ro de commande / PO
              </label>
              <input
                type="text"
                value={purchaseOrderNumber}
                onChange={(e) => setPurchaseOrderNumber(e.target.value)}
                placeholder="NumÃ©ro de commande"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                NumÃ©ro dÃ©claration d&apos;export
              </label>
              <input
                type="text"
                value={exportDeclarationNumber}
                onChange={(e) => setExportDeclarationNumber(e.target.value)}
                placeholder="DÃ©claration d'export"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                NumÃ©ro certificat d&apos;origine
              </label>
              <input
                type="text"
                value={originCertificateNumber}
                onChange={(e) => setOriginCertificateNumber(e.target.value)}
                placeholder="Certificat d'origine"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                NumÃ©ro certificat de conformitÃ©
              </label>
              <input
                type="text"
                value={conformityCertificateNumber}
                onChange={(e) => setConformityCertificateNumber(e.target.value)}
                placeholder="Certificat de conformitÃ©"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                NumÃ©ro licence d&apos;export (optionnel)
              </label>
              <input
                type="text"
                value={exportLicenseNumber}
                onChange={(e) => setExportLicenseNumber(e.target.value)}
                placeholder="Licence d'export"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                NumÃ©ro lettre de crÃ©dit (optionnel)
              </label>
              <input
                type="text"
                value={letterOfCreditNumber}
                onChange={(e) => setLetterOfCreditNumber(e.target.value)}
                placeholder="Lettre de crÃ©dit"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Informations bancaires */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Informations bancaires</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">ChargÃ©es depuis les paramÃ¨tres, modifiables pour cette facture</p>
        </div>
        <div className="p-6">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Nom de la banque
              </label>
              <input
                type="text"
                value={bankingInfo.bankName}
                onChange={(e) => setBankingInfo({ ...bankingInfo, bankName: e.target.value })}
                placeholder="Nom de la banque"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Adresse de la banque
              </label>
              <input
                type="text"
                value={bankingInfo.bankAddress}
                onChange={(e) => setBankingInfo({ ...bankingInfo, bankAddress: e.target.value })}
                placeholder="Adresse complÃ¨te"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                NumÃ©ro IBAN
              </label>
              <input
                type="text"
                value={bankingInfo.iban}
                onChange={(e) => setBankingInfo({ ...bankingInfo, iban: e.target.value })}
                placeholder="IBAN"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Code SWIFT/BIC
              </label>
              <input
                type="text"
                value={bankingInfo.swift}
                onChange={(e) => setBankingInfo({ ...bankingInfo, swift: e.target.value })}
                placeholder="SWIFT/BIC"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Devise du compte
              </label>
              <select
                value={bankingInfo.currency}
                onChange={(e) => setBankingInfo({ ...bankingInfo, currency: e.target.value })}
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              >
                <option value="TND">TND</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="AED">AED</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                RÃ©fÃ©rence paiement
              </label>
              <input
                type="text"
                value={bankingInfo.paymentReference}
                onChange={(e) => setBankingInfo({ ...bankingInfo, paymentReference: e.target.value })}
                placeholder="RÃ©fÃ©rence pour le paiement"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Assurance */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Assurance</h2>
        </div>
        <div className="p-6">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Valeur d&apos;assurance
              </label>
              <input
                type="number"
                step="0.01"
                value={insuranceValue}
                onChange={(e) => setInsuranceValue(parseFloat(e.target.value) || 0)}
                placeholder="Valeur d'assurance"
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Par dÃ©faut: {calculateTotal().toFixed(2)} {currency}
              </p>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                Type d&apos;assurance
              </label>
              <select
                value={insuranceType}
                onChange={(e) => setInsuranceType(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              >
                <option value="">SÃ©lectionner</option>
                <option value="all_risks">Tous risques</option>
                <option value="wpa">WPA (With Particular Average)</option>
                <option value="fpa">FPA (Free of Particular Average)</option>
                <option value="cargo">Assurance cargaison</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Informations complÃ©mentaires */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Informations complÃ©mentaires</h2>
        </div>
        <div className="p-6 space-y-6">
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
              Conditions de paiement
            </label>
            <EditableSelect
              name="paymentTerms"
              options={defaultPaymentTerms}
              value={paymentTerms}
              onValueChange={setPaymentTerms}
              placeholder="SÃ©lectionner ou ajouter des conditions de paiement"
              allowEdit={true}
              allowAdd={true}
            />
          </div>
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
              Notes
            </label>
            <textarea
              name="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none resize-y"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-4">
        <SubmitButton initialData={initialData} />
      </div>
    </div>
  )
}
