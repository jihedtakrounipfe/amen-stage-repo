import Link from "next/link"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { BusinessUnit } from "@prisma/client"
import { Plus } from "lucide-react"
import { VehiclesFilters } from "../_components/VehiclesFilters"
import { BulkShowPricesToggle } from "./BulkShowPricesToggle"

type VehicleListType = "neuf" | "occasion"

export async function VehiclesByConditionPage({
  listType,
}: {
  listType: VehicleListType
}) {
  await requirePermission("trading:vehicles:read")

  const isOccasion = listType === "occasion"

  const vehicles = await prisma.vehicle.findMany({
    where: {
      businessUnit: BusinessUnit.TRADING,
      ...(isOccasion
        ? { condition: "occasion" }
        : {
            OR: [{ condition: "neuf" }, { condition: null }],
          }),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  })

  const priceStats = await prisma.$queryRaw<Array<{ total: bigint; hidden: bigint }>>`
    SELECT
      COUNT(*) AS total,
      COALESCE(SUM(CASE WHEN showPrices = 0 THEN 1 ELSE 0 END), 0) AS hidden
    FROM vehicles
    WHERE businessUnit = 'TRADING'
  `
  const totalTrading = Number(priceStats[0]?.total ?? 0)
  const hiddenCount = Number(priceStats[0]?.hidden ?? 0)
  const allPricesVisible = totalTrading > 0 && hiddenCount === 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            {isOccasion ? "Véhicules d'occasion" : "Véhicules neufs"}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-medium">
            {isOccasion
              ? "Gestion du stock d'occasion uniquement"
              : "Gestion du catalogue neuf uniquement"}
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <BulkShowPricesToggle
            allPricesVisible={allPricesVisible}
            totalCount={totalTrading}
          />
          <Link
            href={
              isOccasion
                ? "/admin/trading/vehicles/new?type=occasion"
                : "/admin/trading/vehicles/new?type=neuf"
            }
          >
            <button
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white shadow-lg transition-all hover:shadow-xl ${
                isOccasion
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F]"
              }`}
            >
              <Plus className="h-4 w-4" />
              {isOccasion ? "Ajouter une occasion" : "Ajouter un neuf"}
            </button>
          </Link>
        </div>
      </div>

      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-800">
        <Link
          href="/admin/trading/vehicles/neuf"
          className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
            !isOccasion
              ? "bg-[#3E4E6F] text-white"
              : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
          }`}
        >
          Neufs
        </Link>
        <Link
          href="/admin/trading/vehicles/occasion"
          className={`rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
            isOccasion
              ? "bg-amber-600 text-white"
              : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
          }`}
        >
          Occasions
        </Link>
      </div>

      <VehiclesFilters vehicles={vehicles} listType={listType} />
    </div>
  )
}
