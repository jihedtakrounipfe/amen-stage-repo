import { requirePermission } from "@/lib/rbac"
import { getVehicleBrandCatalog } from "@/app/actions/vehicle-catalog"
import { importVehicleCatalogFromExisting } from "@/lib/vehicle-catalog-sync"
import { BrandsModelsManager } from "../_components/BrandsModelsManager"

export default async function VehicleBrandsPage() {
  await requirePermission("trading:vehicles:read")

  // Import sans revalidatePath (interdit pendant le rendu de la page).
  await importVehicleCatalogFromExisting()
  const brands = await getVehicleBrandCatalog()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 bg-clip-text text-3xl font-bold text-transparent dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100">
          Marques & modèles
        </h1>
        <p className="mt-1.5 text-sm font-medium text-slate-600 dark:text-slate-300">
          Ajoutez des marques et modèles pour les retrouver dans les formulaires véhicules et versions.
        </p>
      </div>

      <BrandsModelsManager initialBrands={brands} />
    </div>
  )
}
