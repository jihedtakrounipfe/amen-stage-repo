import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { getIncotermLabel } from "@/lib/incoterms"
import { getOrCreateSettings } from "@/app/actions/settings"
import { BusinessUnit } from "@prisma/client"
import { ActionsMenu } from "./ActionsMenu"

export default async function ProformaDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("trading:facturation:read")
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

  // Extraire les données du champ JSON items
  const itemsData = (proforma.items as any) || {}
  const items = Array.isArray(itemsData.items) ? itemsData.items : []
  const exportData = itemsData.exportData || {}
  const importerData = exportData.importerData || {}
  const bankingInfo = exportData.bankingInfo || {}
  const exporterData = exportData.exporterData || {}

  // Charger les settings Trading pour les informations exportateur (fallback)
  const { settings } = await getOrCreateSettings(BusinessUnit.TRADING)
  const tradingSettings = (settings.data as any) || {}

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Proforma {proforma.number}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Détails du proforma
          </p>
        </div>
        <ActionsMenu proformaId={id} />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Informations générales
          </h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Numéro</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">{proforma.number}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Client</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">
                {proforma.client.name || proforma.client.email}
              </dd>
            </div>
            {proforma.partner && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Partenaire</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {proforma.partner.name} ({proforma.partner.type})
                </dd>
              </div>
            )}
            {proforma.vehicle && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Véhicule</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {proforma.vehicle.brand} {proforma.vehicle.model} {proforma.vehicle.year}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Date d&apos;émission</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">
                {new Date(proforma.issueDate).toLocaleDateString("fr-FR")}
              </dd>
            </div>
            {proforma.saleType && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Type de vente</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {proforma.saleType === "TRIANGULAIRE" && "Trading triangulaire"}
                  {proforma.saleType === "DIRECTE" && "Vente directe"}
                  {!["TRIANGULAIRE", "DIRECTE"].includes(proforma.saleType) && proforma.saleType}
                </dd>
              </div>
            )}
            {exportData.proformaLanguage && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Langue du proforma</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {exportData.proformaLanguage === "en" && "English"}
                  {exportData.proformaLanguage === "fr" && "Français"}
                  {exportData.proformaLanguage === "bilingual" && "Bilingue (Français / English)"}
                  {exportData.proformaLanguage === "ar" && "العربية (Arabe)"}
                  {!["en", "fr", "bilingual", "ar"].includes(exportData.proformaLanguage) && exportData.proformaLanguage}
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
                {proforma.amount.toFixed(2)} {proforma.currency}
              </dd>
            </div>
            {proforma.taxAmount && proforma.taxAmount > 0 && (
              <div className="flex justify-between">
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  TVA ({proforma.taxRate}%)
                </dt>
                <dd className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {proforma.taxAmount.toFixed(2)} {proforma.currency}
                </dd>
              </div>
            )}
            <div className="flex justify-between pt-3 border-t border-slate-200 dark:border-slate-700">
              <dt className="text-base font-semibold text-slate-900 dark:text-slate-100">Total TTC</dt>
              <dd className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {proforma.totalAmount.toFixed(2)} {proforma.currency}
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
                        Quantité: {item.quantity} × {item.unitPrice?.toFixed(2) || "0.00"} {proforma.currency}
                      </p>
                    )}
                  </div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {item.total?.toFixed(2) || (item.quantity * item.unitPrice)?.toFixed(2) || "0.00"} {proforma.currency}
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
      {(exportData.incoterm || exportData.loadingPort || exportData.dischargePort || exportData.destinationCountry || exportData.transportMode || exportData.blNumber) && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Informations d&apos;export
          </h2>
          <dl className="grid gap-3 md:grid-cols-2">
            {exportData.incoterm && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Incoterms</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{getIncotermLabel(exportData.incoterm as any)}</dd>
              </div>
            )}
            {exportData.transportMode && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Mode de transport</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{exportData.transportMode}</dd>
              </div>
            )}
            {exportData.loadingPort && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Port de chargement</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{exportData.loadingPort}</dd>
              </div>
            )}
            {exportData.dischargePort && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Port de déchargement</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{exportData.dischargePort}</dd>
              </div>
            )}
            {exportData.destinationCountry && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Pays de destination</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{exportData.destinationCountry}</dd>
              </div>
            )}
            {exportData.blNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Numéro B/L</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{exportData.blNumber}</dd>
              </div>
            )}
            {exportData.blDate && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Date B/L</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {new Date(exportData.blDate).toLocaleDateString("fr-FR")}
                </dd>
              </div>
            )}
            {exportData.carrierName && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Transporteur</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{exportData.carrierName}</dd>
              </div>
            )}
            {exportData.containerNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Numéro de conteneur</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{exportData.containerNumber}</dd>
              </div>
            )}
            {exportData.expectedShipmentDate && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Date expédition prévue</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {new Date(exportData.expectedShipmentDate).toLocaleDateString("fr-FR")}
                </dd>
              </div>
            )}
            {exportData.expectedArrivalDate && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Date arrivée prévue</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {new Date(exportData.expectedArrivalDate).toLocaleDateString("fr-FR")}
                </dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {/* Exportateur */}
      {(exporterData && Object.keys(exporterData).length > 0) && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Informations exportateur
          </h2>
          <dl className="grid gap-3 md:grid-cols-2">
            {Object.entries(exporterData).map(([key, value]: [string, any]) => {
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
      {(importerData && Object.keys(importerData).length > 0) && (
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
      {(exportData.proformaInvoiceNumber || exportData.purchaseOrderNumber || exportData.exportDeclarationNumber || exportData.originCertificateNumber || exportData.conformityCertificateNumber || exportData.exportLicenseNumber || exportData.letterOfCreditNumber) && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Références et documents
          </h2>
          <dl className="grid gap-3 md:grid-cols-2">
            {exportData.proformaInvoiceNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Facture proforma</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{exportData.proformaInvoiceNumber}</dd>
              </div>
            )}
            {exportData.purchaseOrderNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Numéro de commande</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{exportData.purchaseOrderNumber}</dd>
              </div>
            )}
            {exportData.exportDeclarationNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Déclaration d&apos;export</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{exportData.exportDeclarationNumber}</dd>
              </div>
            )}
            {exportData.originCertificateNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Certificat d&apos;origine</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{exportData.originCertificateNumber}</dd>
              </div>
            )}
            {exportData.conformityCertificateNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Certificat de conformité</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{exportData.conformityCertificateNumber}</dd>
              </div>
            )}
            {exportData.exportLicenseNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Licence d&apos;export</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{exportData.exportLicenseNumber}</dd>
              </div>
            )}
            {exportData.letterOfCreditNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Lettre de crédit</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{exportData.letterOfCreditNumber}</dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {/* Informations bancaires */}
      {(bankingInfo && Object.keys(bankingInfo).length > 0) && (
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
                paymentReference: "Référence paiement",
                accountNumber: "Numéro de compte",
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

      {/* Assurance */}
      {exportData.insuranceValue && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Assurance
          </h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Valeur d&apos;assurance</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">
                {Number(exportData.insuranceValue).toFixed(2)} {proforma.currency}
              </dd>
            </div>
            {exportData.insuranceType && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Type d&apos;assurance</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {exportData.insuranceType === "all_risks" && "Tous risques"}
                  {exportData.insuranceType === "basic" && "Basique"}
                  {exportData.insuranceType === "extended" && "Étendue"}
                  {!["all_risks", "basic", "extended"].includes(exportData.insuranceType) && exportData.insuranceType}
                </dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {/* Conditions de paiement */}
      {exportData.paymentTerms && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Conditions de paiement
          </h2>
          <p className="text-sm text-slate-900 dark:text-slate-100">{exportData.paymentTerms}</p>
        </div>
      )}

      {/* Notes */}
      {proforma.notes && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Notes
          </h2>
          <p className="text-sm text-slate-900 dark:text-slate-100">{proforma.notes}</p>
        </div>
      )}
    </div>
  )
}
