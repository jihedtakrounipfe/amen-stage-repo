import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import Link from "next/link"
import { getIncotermLabel } from "@/lib/incoterms"
import { getOrCreateSettings } from "@/app/actions/settings"
import { BusinessUnit } from "@prisma/client"
import { ActionsMenu } from "./ActionsMenu"

export default async function QuoteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("amen:devis:read")
  const { id } = await params

  const quote = await prisma.quote.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, name: true, email: true, clientData: true } },
      partner: { select: { id: true, name: true, type: true } },
      vehicle: { select: { id: true, brand: true, model: true, year: true } },
    },
  })

  if (!quote) {
    return <div>Devis introuvable</div>
  }

  // Extraire les données du champ JSON items
  const itemsData = (quote.items as any) || {}
  const items = Array.isArray(itemsData.items) ? itemsData.items : []
  const quoteAdditionalData = itemsData.quoteAdditionalData || {}
  const exportData = quoteAdditionalData.exportData || {}
  const importerData = quoteAdditionalData.importerData || {}
  const bankingInfo = quoteAdditionalData.bankingInfo || {}

  // Charger les settings Trading pour les informations exportateur (fallback)
  const { settings } = await getOrCreateSettings(BusinessUnit.AMEN)
  const tradingSettings = (settings.data as any) || {}

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
            Devis {quote.number}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Détails du devis
          </p>
        </div>
        <ActionsMenu quoteId={id} />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Informations générales
          </h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Numéro</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">{quote.number}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Statut</dt>
              <dd>
                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                  quote.status === "ACCEPTED" ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" :
                  quote.status === "REJECTED" ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400" :
                  quote.status === "EXPIRED" ? "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400" :
                  quote.status === "SENT" ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400" :
                  "bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300"
                }`}>
                  {quote.status === "ACCEPTED" && "Accepté"}
                  {quote.status === "REJECTED" && "Rejeté"}
                  {quote.status === "EXPIRED" && "Expiré"}
                  {quote.status === "SENT" && "Envoyé"}
                  {quote.status === "DRAFT" && "Brouillon"}
                  {!["ACCEPTED", "REJECTED", "EXPIRED", "SENT", "DRAFT"].includes(quote.status) && quote.status}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Client</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">
                {quote.client.name || quote.client.email}
              </dd>
            </div>
            {quote.partner && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Partenaire</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {quote.partner.name} ({quote.partner.type})
                </dd>
              </div>
            )}
            {quote.vehicle && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Véhicule</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {quote.vehicle.brand} {quote.vehicle.model} {quote.vehicle.year}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Date d&apos;émission</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">
                {new Date(quote.issueDate).toLocaleDateString("fr-FR")}
              </dd>
            </div>
            {quote.validUntil && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Valide jusqu&apos;au</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {new Date(quote.validUntil).toLocaleDateString("fr-FR")}
                </dd>
              </div>
            )}
            {quote.saleType && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Type de vente</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {quote.saleType === "TRIANGULAIRE" && "Trading triangulaire"}
                  {quote.saleType === "DIRECTE" && "Vente directe"}
                  {!["TRIANGULAIRE", "DIRECTE"].includes(quote.saleType) && quote.saleType}
                </dd>
              </div>
            )}
            {quoteAdditionalData.quoteLanguage && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Langue du devis</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {quoteAdditionalData.quoteLanguage === "en" && "English"}
                  {quoteAdditionalData.quoteLanguage === "fr" && "Français"}
                  {quoteAdditionalData.quoteLanguage === "bilingual" && "Bilingue (Français / English)"}
                  {quoteAdditionalData.quoteLanguage === "ar" && "العربية (Arabe)"}
                  {!["en", "fr", "bilingual", "ar"].includes(quoteAdditionalData.quoteLanguage) && quoteAdditionalData.quoteLanguage}
                </dd>
              </div>
            )}
          </dl>
        </div>

        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Montants
          </h2>
          <dl className="space-y-3">
            <div className="flex justify-between">
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Montant HT</dt>
              <dd className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {quote.amount.toFixed(2)} {quote.currency}
              </dd>
            </div>
            {quote.taxAmount && quote.taxAmount > 0 && (
              <div className="flex justify-between">
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  TVA ({quote.taxRate}%)
                </dt>
                <dd className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {quote.taxAmount.toFixed(2)} {quote.currency}
                </dd>
              </div>
            )}
            <div className="flex justify-between pt-3 border-t border-slate-200 dark:border-slate-700">
              <dt className="text-base font-semibold text-slate-900 dark:text-slate-100">Total TTC</dt>
              <dd className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {quote.totalAmount.toFixed(2)} {quote.currency}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Articles */}
      {items.length > 0 && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Articles
          </h2>
          <div className="space-y-4">
            {items.map((item: any, index: number) => (
              <div key={index} className="p-4 border border-slate-200 dark:border-slate-700 rounded-lg">
                <div className="flex justify-between items-start mb-3">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {item.description || "Article"}
                    </p>
                    {item.quantity && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                        Quantité: {item.quantity} × {item.unitPrice?.toFixed(2) || "0.00"} {quote.currency}
                      </p>
                    )}
                  </div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {item.total?.toFixed(2) || (item.quantity * item.unitPrice)?.toFixed(2) || "0.00"} {quote.currency}
                  </p>
                </div>
                {(item.vin || item.chassisNumber || item.registrationNumber || item.mileage || item.weight || item.hsCode || item.countryOfOrigin) && (
                  <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700">
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">Détails véhicule:</p>
                    <div className="grid gap-2 md:grid-cols-2 text-xs">
                      {item.vin && (
                        <div>
                          <span className="text-slate-600 dark:text-slate-400">VIN:</span>{" "}
                          <span className="text-slate-900 dark:text-slate-100">{item.vin}</span>
                        </div>
                      )}
                      {item.chassisNumber && (
                        <div>
                          <span className="text-slate-600 dark:text-slate-400">Châssis:</span>{" "}
                          <span className="text-slate-900 dark:text-slate-100">{item.chassisNumber}</span>
                        </div>
                      )}
                      {item.registrationNumber && (
                        <div>
                          <span className="text-slate-600 dark:text-slate-400">Immatriculation:</span>{" "}
                          <span className="text-slate-900 dark:text-slate-100">{item.registrationNumber}</span>
                        </div>
                      )}
                      {item.mileage && (
                        <div>
                          <span className="text-slate-600 dark:text-slate-400">Kilométrage:</span>{" "}
                          <span className="text-slate-900 dark:text-slate-100">{item.mileage.toLocaleString()} km</span>
                        </div>
                      )}
                      {item.weight && (
                        <div>
                          <span className="text-slate-600 dark:text-slate-400">Poids:</span>{" "}
                          <span className="text-slate-900 dark:text-slate-100">{item.weight} kg</span>
                        </div>
                      )}
                      {item.hsCode && (
                        <div>
                          <span className="text-slate-600 dark:text-slate-400">Code HS:</span>{" "}
                          <span className="text-slate-900 dark:text-slate-100">{item.hsCode}</span>
                        </div>
                      )}
                      {item.countryOfOrigin && (
                        <div>
                          <span className="text-slate-600 dark:text-slate-400">Pays d&apos;origine:</span>{" "}
                          <span className="text-slate-900 dark:text-slate-100">{item.countryOfOrigin}</span>
                        </div>
                      )}
                    </div>
                    {(item.originCertificate || item.conformityCertificate || item.nonGageCertificate) && (
                      <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                        <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Certificats:</p>
                        <div className="space-y-1 text-xs">
                          {item.originCertificate && (
                            <div>
                              <span className="text-slate-600 dark:text-slate-400">Certificat d&apos;origine:</span>{" "}
                              <span className="text-slate-900 dark:text-slate-100">{item.originCertificate}</span>
                            </div>
                          )}
                          {item.conformityCertificate && (
                            <div>
                              <span className="text-slate-600 dark:text-slate-400">Certificat de conformité:</span>{" "}
                              <span className="text-slate-900 dark:text-slate-100">{item.conformityCertificate}</span>
                            </div>
                          )}
                          {item.nonGageCertificate && (
                            <div>
                              <span className="text-slate-600 dark:text-slate-400">Certificat de non-gage:</span>{" "}
                              <span className="text-slate-900 dark:text-slate-100">{item.nonGageCertificate}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Informations d'export */}
      {(quoteAdditionalData.incoterm || quoteAdditionalData.loadingPort || quoteAdditionalData.dischargePort || quoteAdditionalData.destinationCountry || quoteAdditionalData.transportMode) && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Informations d&apos;export
          </h2>
          <dl className="grid gap-3 md:grid-cols-2">
            {quoteAdditionalData.incoterm && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Incoterms</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{getIncotermLabel(quoteAdditionalData.incoterm as any)}</dd>
              </div>
            )}
            {quoteAdditionalData.transportMode && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Mode de transport</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{quoteAdditionalData.transportMode}</dd>
              </div>
            )}
            {quoteAdditionalData.loadingPort && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Port de chargement</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{quoteAdditionalData.loadingPort}</dd>
              </div>
            )}
            {quoteAdditionalData.dischargePort && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Port de déchargement</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{quoteAdditionalData.dischargePort}</dd>
              </div>
            )}
            {quoteAdditionalData.destinationCountry && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Pays de destination</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{quoteAdditionalData.destinationCountry}</dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {/* Exportateur */}
      {exportData && typeof exportData === "object" && Object.keys(exportData).length > 0 && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Informations exportateur
          </h2>
          <dl className="grid gap-3 md:grid-cols-2">
            {Object.entries(exportData).map(([key, value]: [string, any]) => {
              if (!value) return null
              const labels: Record<string, string> = {
                companyName: "Nom entreprise",
                address: "Adresse",
                city: "Ville",
                postalCode: "Code postal",
                country: "Pays",
                registrationNumber: "Numéro d'enregistrement",
                eori: "Numéro EORI",
                vatNumber: "Numéro TVA",
                dubaiLicense: "Licence zone franche Dubai",
                phone: "Téléphone",
                email: "Email",
                website: "Site web",
              }
              return (
                <div key={key}>
                  <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">
                    {labels[key] || key}
                  </dt>
                  <dd className="text-sm text-slate-900 dark:text-slate-100">{String(value)}</dd>
                </div>
              )
            })}
          </dl>
        </div>
      )}

      {/* Importateur */}
      {importerData && typeof importerData === "object" && Object.keys(importerData).length > 0 && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Informations importateur
          </h2>
          <dl className="grid gap-3 md:grid-cols-2">
            {Object.entries(importerData).map(([key, value]: [string, any]) => {
              if (!value) return null
              const labels: Record<string, string> = {
                companyName: "Nom entreprise",
                address: "Adresse",
                city: "Ville",
                postalCode: "Code postal",
                country: "Pays",
                registrationNumber: "Numéro d'enregistrement",
                eori: "Numéro EORI",
                vatNumber: "Numéro TVA",
                phone: "Téléphone",
                email: "Email",
              }
              return (
                <div key={key}>
                  <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">
                    {labels[key] || key}
                  </dt>
                  <dd className="text-sm text-slate-900 dark:text-slate-100">{String(value)}</dd>
                </div>
              )
            })}
          </dl>
        </div>
      )}

      {/* Références et documents */}
      {(quoteAdditionalData.quoteReferenceNumber || quoteAdditionalData.purchaseOrderNumber || quoteAdditionalData.exportDeclarationNumber || quoteAdditionalData.originCertificateNumber || quoteAdditionalData.conformityCertificateNumber || quoteAdditionalData.exportLicenseNumber || quoteAdditionalData.letterOfCreditNumber) && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Références et documents
          </h2>
          <dl className="grid gap-3 md:grid-cols-2">
            {quoteAdditionalData.quoteReferenceNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Référence devis</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{quoteAdditionalData.quoteReferenceNumber}</dd>
              </div>
            )}
            {quoteAdditionalData.purchaseOrderNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Numéro de commande</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{quoteAdditionalData.purchaseOrderNumber}</dd>
              </div>
            )}
            {quoteAdditionalData.exportDeclarationNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Déclaration d&apos;export</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{quoteAdditionalData.exportDeclarationNumber}</dd>
              </div>
            )}
            {quoteAdditionalData.originCertificateNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Certificat d&apos;origine</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{quoteAdditionalData.originCertificateNumber}</dd>
              </div>
            )}
            {quoteAdditionalData.conformityCertificateNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Certificat de conformité</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{quoteAdditionalData.conformityCertificateNumber}</dd>
              </div>
            )}
            {quoteAdditionalData.exportLicenseNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Licence d&apos;export</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{quoteAdditionalData.exportLicenseNumber}</dd>
              </div>
            )}
            {quoteAdditionalData.letterOfCreditNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Lettre de crédit</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{quoteAdditionalData.letterOfCreditNumber}</dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {/* Informations bancaires */}
      {bankingInfo && typeof bankingInfo === "object" && Object.keys(bankingInfo).length > 0 && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Informations bancaires
          </h2>
          <dl className="grid gap-3 md:grid-cols-2">
            {Object.entries(bankingInfo).map(([key, value]: [string, any]) => {
              if (!value) return null
              const labels: Record<string, string> = {
                bankName: "Nom de la banque",
                bankAddress: "Adresse de la banque",
                iban: "Numéro IBAN",
                swift: "Code SWIFT/BIC",
                currency: "Devise du compte",
                accountNumber: "Numéro de compte",
                paymentReference: "Référence paiement",
              }
              return (
                <div key={key}>
                  <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">
                    {labels[key] || key}
                  </dt>
                  <dd className="text-sm text-slate-900 dark:text-slate-100">{String(value)}</dd>
                </div>
              )
            })}
          </dl>
        </div>
      )}

      {/* Conditions de paiement */}
      {quoteAdditionalData.paymentTerms && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Conditions de paiement
          </h2>
          <p className="text-sm text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
            {quoteAdditionalData.paymentTerms}
          </p>
        </div>
      )}

      {/* Notes */}
      {quote.notes && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Notes
          </h2>
          <p className="text-sm text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
            {quote.notes}
          </p>
        </div>
      )}
    </div>
  )
}
