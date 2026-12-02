import { requirePermission } from "@/lib/rbac"
import { getVehicleBrandCatalog } from "@/app/actions/vehicle-catalog"
import { importVehicleCatalogFromExisting } from "@/lib/vehicle-catalog-sync"
import { BrandsModelsManager } from "@/app/admin/trading/vehicles/_components/BrandsModelsManager"

export const dynamic = "force-dynamic"

export default async function AmenCarsBrandsPage() {
  await requirePermission("amen:vehicles:read")

  await importVehicleCatalogFromExisting()
  const brands = await getVehicleBrandCatalog()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl tracking-tight md:text-5xl">Marques & modèles</h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--cars-muted)]">
          Catalogue partagé avec Tritonis. Les marques et modèles créés ici apparaissent dans les
          formulaires Amen Cars et Tritonis.
        </p>
      </div>

      <div className="border border-[var(--cars-line)] bg-white p-6 dark:bg-[#111] md:p-8">
        <BrandsModelsManager initialBrands={brands} />
      </div>
    </div>
  )
}
