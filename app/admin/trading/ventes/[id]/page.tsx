import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import Link from "next/link"
import { AmenActions } from "./AmenActions"

export default async function SaleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("trading:ventes:read")
  const { id } = await params

  const sale = await prisma.sale.findUnique({
    where: { id },
      include: {
        client: { select: { id: true, name: true, email: true } },
        vehicle: { select: { id: true, brand: true, model: true, year: true } },
        product: { select: { id: true, name: true, type: true } },
        partner: { select: { id: true, name: true, type: true } },
        invoice: { select: { id: true, number: true } },
        quote: { select: { id: true, number: true } },
        workflow: { select: { id: true, currentStep: true } },
        dossier: { select: { id: true } },
      },
  })

  if (!sale) {
    return <div>Vente introuvable</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Vente {sale.saleNumber}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Détails de la vente
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/admin/trading/ventes/${id}/edit`}
            className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Éditer
          </Link>
          <Link
            href="/admin/trading/ventes"
            className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Retour
          </Link>
        </div>
      </div>

      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-700">
        <Link
          href={`/admin/trading/ventes/${id}`}
          className="px-4 py-2 text-sm font-medium border-b-2 border-[#3E4E6F] text-[#3E4E6F] dark:text-[#5A6A8F]"
        >
          Détails
        </Link>
        <Link
          href={`/admin/trading/ventes/${id}/workflow`}
          className="px-4 py-2 text-sm font-medium border-b-2 border-transparent hover:border-[#3E4E6F] text-slate-600 dark:text-slate-400 hover:text-[#3E4E6F] dark:hover:text-[#5A6A8F]"
        >
          Workflow
          {sale.workflow && (
            <span className="ml-2 px-2 py-0.5 text-xs bg-[rgba(46,58,95,0.15)] dark:bg-[rgba(62,78,111,0.2)] rounded-full">
              {sale.workflow.currentStep}
            </span>
          )}
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Informations générales
          </h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Numéro</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">{sale.saleNumber}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Type</dt>
              <dd>
                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                  sale.saleType === "DIRECTE"
                    ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
                    : "bg-[rgba(46,58,95,0.15)] text-[#2E3A5F] dark:bg-[rgba(62,78,111,0.2)] dark:text-[#5A6A8F]"
                }`}>
                  {sale.saleType}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Client</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">
                {sale.client.name || sale.client.email}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">
                {sale.vehicle ? "Véhicule" : "Produit"}
              </dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">
                {sale.vehicle
                  ? `${sale.vehicle.brand} ${sale.vehicle.model} ${sale.vehicle.year}`
                  : sale.product
                  ? sale.product.name
                  : "-"}
              </dd>
            </div>
            {sale.partner && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Partenaire (intermédiaire)</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {sale.partner.name} ({sale.partner.type})
                </dd>
              </div>
            )}
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Date de vente</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">
                {new Date(sale.saleDate).toLocaleDateString("fr-FR")}
              </dd>
            </div>
            {sale.deliveryDate && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Date de livraison</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  {new Date(sale.deliveryDate).toLocaleDateString("fr-FR")}
                </dd>
              </div>
            )}
          </dl>
        </div>

        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Montant et documents
          </h2>
          <dl className="space-y-3">
            <div className="flex justify-between pt-3">
              <dt className="text-base font-semibold text-slate-900 dark:text-slate-100">Montant</dt>
              <dd className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {sale.amount.toFixed(2)} {sale.currency}
              </dd>
            </div>
            {sale.invoice && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Facture</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  <Link
                    href={`/admin/trading/facturation/factures/${sale.invoice.id}`}
                    className="text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F] dark:hover:text-[#3E4E6F]"
                  >
                    {sale.invoice.number}
                  </Link>
                </dd>
              </div>
            )}
            {sale.quote && (
              <div>
                <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Devis</dt>
                <dd className="text-sm text-slate-900 dark:text-slate-100">
                  <Link
                    href={`/admin/trading/facturation/devis/${sale.quote.id}`}
                    className="text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F] dark:hover:text-[#3E4E6F]"
                  >
                    {sale.quote.number}
                  </Link>
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      {/* Actions Amen */}
      <AmenActions saleId={id} hasDossier={!!sale.dossier} />
    </div>
  )
}

