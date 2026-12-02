import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit, PartnerType } from "@prisma/client"
import Link from "next/link"

export default async function AmenIntegrationPage() {
  await requirePermission("trading:partenaires:read")

  const amenPartner = await prisma.businessPartner.findFirst({
    where: {
      businessUnit: BusinessUnit.TRADING,
      type: PartnerType.AMEN_GLOBAL,
    },
  })

  return (
    <div className="space-y-6">
      <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
          Amen Global Assistance
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
          Intégration avec Amen Global Assistance
        </p>
      </div>

      {amenPartner ? (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Partenaire configuré
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
            Le partenaire Amen Global Assistance est configuré et peut être utilisé dans les transactions.
          </p>
          <Link
            href={`/admin/trading/partenaires/${amenPartner.id}`}
            className="text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F] dark:hover:text-[#3E4E6F]"
          >
            Voir les détails →
          </Link>
        </div>
      ) : (
        <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl p-6">
          <p className="text-slate-600 dark:text-slate-400">
            Aucun partenaire Amen Global Assistance configuré. Créez-en un depuis la page des partenaires.
          </p>
        </div>
      )}
    </div>
  )
}


