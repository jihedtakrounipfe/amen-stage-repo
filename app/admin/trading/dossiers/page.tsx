import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit } from "@prisma/client"
import { Plus } from "lucide-react"
import { DossiersView } from "./_components/DossiersView"

export default async function TradingDossiersAdminPage() {
  await requirePermission("trading:dossiers:read")

  const dossiers = await prisma.dossier.findMany({
    where: { businessUnit: BusinessUnit.TRADING },
    orderBy: { updatedAt: "desc" },
    include: { 
      user: true, 
      vehicle: true,
      documents: { select: { id: true } }
    },
    take: 200,
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Dossiers
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Gestion des dossiers clients
          </p>
        </div>
        <Link href="/admin/trading/dossiers/new">
          <button className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-medium rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl transition-all duration-300">
            <Plus className="h-4 w-4" />
            Nouveau dossier
          </button>
        </Link>
      </div>

      <DossiersView dossiers={dossiers} />
    </div>
  )
}



