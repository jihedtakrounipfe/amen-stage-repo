import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import Link from "next/link"

export default async function PartnerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("trading:partenaires:read")
  const { id } = await params

  const partner = await prisma.businessPartner.findUnique({
    where: { id },
  })

  if (!partner) {
    return <div>Partenaire introuvable</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            {partner.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Détails du partenaire
          </p>
        </div>
        <Link
          href="/admin/trading/partenaires"
          className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Retour
        </Link>
      </div>

      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
          Informations générales
        </h2>
        <dl className="space-y-3">
          <div>
            <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Type</dt>
            <dd className="text-sm text-slate-900 dark:text-slate-100">{partner.type}</dd>
          </div>
          {partner.email && (
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Email</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">{partner.email}</dd>
            </div>
          )}
          {partner.phone && (
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Téléphone</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">{partner.phone}</dd>
            </div>
          )}
          {partner.taxId && (
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Numéro d&apos;identification fiscale</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">{partner.taxId}</dd>
            </div>
          )}
          {partner.registrationNumber && (
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Numéro d&apos;enregistrement</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">{partner.registrationNumber}</dd>
            </div>
          )}
          {partner.contactPerson && (
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Personne de contact</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">{partner.contactPerson}</dd>
            </div>
          )}
          {partner.notes && (
            <div>
              <dt className="text-sm font-medium text-slate-600 dark:text-slate-400">Notes</dt>
              <dd className="text-sm text-slate-900 dark:text-slate-100">{partner.notes}</dd>
            </div>
          )}
        </dl>
      </div>
    </div>
  )
}

