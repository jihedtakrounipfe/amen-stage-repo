import Link from "next/link"
import { Plus } from "lucide-react"
import { BusinessUnit, VehicleChannel } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { listAmenCarsAdmin } from "@/app/actions/amen-cars-vehicle"
import { CarsBulkShowPricesToggle } from "./_components/CarsBulkShowPricesToggle"
import { CarsVehiclesFilters } from "./_components/CarsVehiclesFilters"

export const dynamic = "force-dynamic"

const AMEN_CARS_LIST_WHERE = {
  businessUnit: BusinessUnit.AMEN,
  condition: "occasion",
  channel: VehicleChannel.PUBLIC,
} as const

export default async function AdminAmenCarsPage() {
  const vehicles = await listAmenCarsAdmin()

  const [totalCount, hiddenCount] = await Promise.all([
    prisma.vehicle.count({ where: AMEN_CARS_LIST_WHERE }),
    prisma.vehicle.count({
      where: { ...AMEN_CARS_LIST_WHERE, showPrices: false },
    }),
  ])
  const allPricesVisible = totalCount > 0 && hiddenCount === 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-4xl tracking-tight md:text-5xl">Catalogue occasions</h1>
          <p className="mt-2 text-sm text-[var(--cars-muted)]">
            {totalCount} fiche{totalCount > 1 ? "s" : ""} · prix en TND · site public Amen Cars
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <CarsBulkShowPricesToggle
            allPricesVisible={allPricesVisible}
            totalCount={totalCount}
          />
          <Link
            href="/admin/cars/new"
            className="inline-flex items-center justify-center gap-2 bg-[#0A0A0A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#E31B23]"
          >
            <Plus className="h-4 w-4" />
            Nouvelle fiche
          </Link>
        </div>
      </div>

      <CarsVehiclesFilters
        vehicles={vehicles.map((vehicle) => ({
          id: vehicle.id,
          brand: vehicle.brand,
          model: vehicle.model,
          year: vehicle.year,
          price: vehicle.price,
          mileage: vehicle.mileage,
          fuelType: vehicle.fuelType,
          transmission: vehicle.transmission,
          status: vehicle.status,
          channel: vehicle.channel,
          showPrices: vehicle.showPrices,
        }))}
      />
    </div>
  )
}
