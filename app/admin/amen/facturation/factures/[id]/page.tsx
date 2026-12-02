import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { updateInvoice, deleteInvoice } from "@/app/actions/invoice"
import { InvoiceStatus } from "@prisma/client"
import { redirect } from "next/navigation"
import { getIncotermLabel } from "@/lib/incoterms"
import { ActionsMenu } from "./ActionsMenu"
import { SubmitButton } from "../../../_components/SubmitButton"

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("amen:facturation:read")
  const { id } = await params

  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, name: true, email: true } },
      partner: { select: { id: true, name: true, type: true } },
      vehicle: { select: { id: true, brand: true, model: true, year: true } },
      dossier: { select: { id: true, status: true } },
    },
  })

  if (!invoice) {
    return <div>Facture introuvable</div>
  }

  async function update(formData: FormData) {
    "use server"
    const { id: invoiceId } = await params
    const status = formData.get("status") as InvoiceStatus
    const res = await updateInvoice(invoiceId, { status })
    if (res.success) {
      redirect(`/admin/amen/facturation/factures/${invoiceId}`)
    }
  }

  async function deleteAction() {
    "use server"
    const { id: invoiceId } = await params
    return await deleteInvoice(invoiceId)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
            Facture {invoice.number}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Détails de la facture
          </p>
        </div>
        <ActionsMenu invoiceId={id} canDelete={invoice.status === "DRAFT"} deleteAction={deleteAction} />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Informations générales
          </h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Numéro</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">{invoice.number}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Statut</dt>
              <dd>
                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                  invoice.status === "PAID" ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" :
                  invoice.status === "SENT" ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400" :
                  invoice.status === "OVERDUE" ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400" :
                  "bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300"
                }`}>
                  {invoice.status}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Client</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">
                {invoice.client.name || invoice.client.email}
              </dd>
            </div>
            {invoice.partner && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Partenaire</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {invoice.partner.name} ({invoice.partner.type})
                </dd>
              </div>
            )}
            {invoice.vehicle && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Véhicule</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {invoice.vehicle.brand} {invoice.vehicle.model} {invoice.vehicle.year}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Date d&apos;émission</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">
                {new Date(invoice.issueDate).toLocaleDateString("fr-FR")}
              </dd>
            </div>
            {invoice.dueDate && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Date d&apos;échéance</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {new Date(invoice.dueDate).toLocaleDateString("fr-FR")}
                </dd>
              </div>
            )}
            {invoice.invoiceLanguage && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Langue de la facture</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {invoice.invoiceLanguage === "en" && "English"}
                  {invoice.invoiceLanguage === "fr" && "Français"}
                  {invoice.invoiceLanguage === "bilingual" && "Bilingue (Français / English)"}
                  {invoice.invoiceLanguage === "ar" && "العربية (Arabe)"}
                  {!["en", "fr", "bilingual", "ar"].includes(invoice.invoiceLanguage) && invoice.invoiceLanguage}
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
                {invoice.amount.toFixed(2)} {invoice.currency}
              </dd>
            </div>
            {invoice.taxAmount && invoice.taxAmount > 0 && (
              <div className="flex justify-between">
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  TVA ({invoice.taxRate}%)
                </dt>
                <dd className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {invoice.taxAmount.toFixed(2)} {invoice.currency}
                </dd>
              </div>
            )}
            <div className="flex justify-between pt-3 border-t border-slate-200 dark:border-slate-700">
              <dt className="text-base font-semibold text-slate-900 dark:text-slate-100">Total TTC</dt>
              <dd className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {invoice.totalAmount.toFixed(2)} {invoice.currency}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {invoice.items && Array.isArray(invoice.items) && invoice.items.length > 0 && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Articles
          </h2>
          <div className="space-y-4">
            {(invoice.items as any[]).map((item: any, index: number) => (
              <div key={index} className="p-4 border border-slate-200 dark:border-slate-700 rounded-lg">
                <div className="flex justify-between items-start mb-3">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {item.description || "Article"}
                    </p>
                    {item.quantity && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                        Quantité: {item.quantity} × {item.unitPrice?.toFixed(2) || "0.00"} {invoice.currency}
                      </p>
                    )}
                  </div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {item.total?.toFixed(2) || (item.quantity * item.unitPrice)?.toFixed(2) || "0.00"} {invoice.currency}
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
      {(invoice.incoterm || invoice.loadingPort || invoice.dischargePort || invoice.destinationCountry || invoice.transportMode || invoice.blNumber) && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Informations d&apos;export
          </h2>
          <dl className="grid gap-3 md:grid-cols-2">
            {invoice.incoterm && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Incoterms</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{getIncotermLabel(invoice.incoterm)}</dd>
              </div>
            )}
            {invoice.transportMode && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Mode de transport</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{invoice.transportMode}</dd>
              </div>
            )}
            {invoice.loadingPort && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Port de chargement</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{invoice.loadingPort}</dd>
              </div>
            )}
            {invoice.dischargePort && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Port de déchargement</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{invoice.dischargePort}</dd>
              </div>
            )}
            {invoice.destinationCountry && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Pays de destination</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{invoice.destinationCountry}</dd>
              </div>
            )}
            {invoice.blNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Numéro B/L</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{invoice.blNumber}</dd>
              </div>
            )}
            {invoice.blDate && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Date B/L</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {new Date(invoice.blDate).toLocaleDateString("fr-FR")}
                </dd>
              </div>
            )}
            {invoice.carrierName && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Transporteur</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{invoice.carrierName}</dd>
              </div>
            )}
            {invoice.containerNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Numéro de conteneur</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{invoice.containerNumber}</dd>
              </div>
            )}
            {invoice.expectedShipmentDate && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Date expédition prévue</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {new Date(invoice.expectedShipmentDate).toLocaleDateString("fr-FR")}
                </dd>
              </div>
            )}
            {invoice.expectedArrivalDate && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Date arrivée prévue</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {new Date(invoice.expectedArrivalDate).toLocaleDateString("fr-FR")}
                </dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {/* Exportateur */}
      {invoice.exportData && typeof invoice.exportData === "object" && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Informations exportateur
          </h2>
          <dl className="grid gap-3 md:grid-cols-2">
            {Object.entries(invoice.exportData as any).map(([key, value]: [string, any]) => {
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
      {invoice.importerData && typeof invoice.importerData === "object" && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Informations importateur
          </h2>
          <dl className="grid gap-3 md:grid-cols-2">
            {Object.entries(invoice.importerData as any).map(([key, value]: [string, any]) => {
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
      {(invoice.proformaInvoiceNumber || invoice.purchaseOrderNumber || invoice.exportDeclarationNumber || invoice.originCertificateNumber || invoice.conformityCertificateNumber || invoice.exportLicenseNumber || invoice.letterOfCreditNumber) && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Références et documents
          </h2>
          <dl className="grid gap-3 md:grid-cols-2">
            {invoice.proformaInvoiceNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Facture proforma</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{invoice.proformaInvoiceNumber}</dd>
              </div>
            )}
            {invoice.purchaseOrderNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Numéro de commande</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{invoice.purchaseOrderNumber}</dd>
              </div>
            )}
            {invoice.exportDeclarationNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Déclaration d&apos;export</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{invoice.exportDeclarationNumber}</dd>
              </div>
            )}
            {invoice.originCertificateNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Certificat d&apos;origine</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{invoice.originCertificateNumber}</dd>
              </div>
            )}
            {invoice.conformityCertificateNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Certificat de conformité</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{invoice.conformityCertificateNumber}</dd>
              </div>
            )}
            {invoice.exportLicenseNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Licence d&apos;export</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{invoice.exportLicenseNumber}</dd>
              </div>
            )}
            {invoice.letterOfCreditNumber && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Lettre de crédit</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">{invoice.letterOfCreditNumber}</dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {/* Informations bancaires */}
      {invoice.bankingInfo && typeof invoice.bankingInfo === "object" && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Informations bancaires
          </h2>
          <dl className="grid gap-3 md:grid-cols-2">
            {Object.entries(invoice.bankingInfo as any).map(([key, value]: [string, any]) => {
              if (!value) return null
              const labels: Record<string, string> = {
                bankName: "Nom de la banque",
                bankAddress: "Adresse de la banque",
                iban: "Numéro IBAN",
                swift: "Code SWIFT/BIC",
                currency: "Devise du compte",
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

      {/* Assurance */}
      {invoice.insuranceValue && (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Assurance
          </h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Valeur d&apos;assurance</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">
                {invoice.insuranceValue.toFixed(2)} {invoice.currency}
              </dd>
            </div>
          </dl>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <form action={update} className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Modifier le statut
          </h2>
          <div className="flex gap-4">
            <select
              name="status"
              defaultValue={invoice.status}
              className="h-11 flex-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
            >
              {Object.values(InvoiceStatus).map((status) => (
                <option key={status} value={status}>
                  {status === "DRAFT" && "Brouillon"}
                  {status === "SENT" && "Envoyée"}
                  {status === "PAID" && "Payée"}
                  {status === "OVERDUE" && "En retard"}
                  {status === "CANCELLED" && "Annulée"}
                  {!["DRAFT", "SENT", "PAID", "OVERDUE", "CANCELLED"].includes(status) && status}
                </option>
              ))}
            </select>
            <SubmitButton label="Mettre à jour" className="px-4 py-2 bg-amen-primary hover:bg-amen-primary-dark text-white text-sm font-medium rounded-lg disabled:opacity-50 disabled:cursor-not-allowed" />
          </div>
        </form>

        {invoice.status !== "CANCELLED" && (
          <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
              Actions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {invoice.status === "DRAFT" 
                ? "Vous pouvez supprimer cette facture car elle est encore en brouillon."
                : "Pour annuler une facture envoyée, utilisez le statut 'Annulée' au lieu de supprimer."
              }
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

