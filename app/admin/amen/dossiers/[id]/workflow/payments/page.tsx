import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import Link from "next/link"
import { PaymentManager } from "../_components/PaymentManager"

export default async function PaymentsPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("trading:ventes:read")
  const { id } = await params

  const sale = await prisma.sale.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, name: true, email: true } },
      workflow: true,
    },
  })

  if (!sale || !sale.workflow) {
    return (
      <div className="space-y-6">
        <div className="text-center py-12">
          <p className="text-slate-500 dark:text-slate-400">Vente ou workflow introuvable</p>
          <Link
            href={`/admin/trading/ventes/${id}/workflow`}
            className="text-[#3E4E6F] hover:text-[#2E3A5F] mt-4 inline-block"
          >
            Retour au workflow
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Gestion des Paiements - {sale.saleNumber}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Suivi et enregistrement des paiements
          </p>
        </div>
        <Link
          href={`/admin/trading/ventes/${id}/workflow`}
          className="px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Retour au workflow
        </Link>
      </div>

      <PaymentManager
        workflowId={sale.workflow.id}
        saleId={sale.id}
        workflow={sale.workflow}
        saleType={sale.saleType}
        saleAmount={sale.amount}
      />
    </div>
  )
}



