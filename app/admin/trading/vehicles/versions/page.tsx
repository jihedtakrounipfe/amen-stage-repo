import { prisma } from "@/lib/prisma"
import { getVehicleVersions } from "@/app/actions/vehicle-version"
import { requirePermission } from "@/lib/rbac"
import Link from "next/link"
import { Plus, Edit, Trash2, Eye, Copy } from "lucide-react"
import { DeleteVersionButton } from "../_components/DeleteVersionButton"
import { DuplicateVersionButton } from "../_components/DuplicateVersionButton"
import { ToggleVersionVisibilityButton } from "../_components/ToggleVersionVisibilityButton"

export default async function VehicleVersionsPage({
  searchParams,
}: {
  searchParams: Promise<{ brand?: string; model?: string; year?: string }>
}) {
  await requirePermission("trading:vehicles:read")
  const params = await searchParams

  // Récupérer toutes les marques distinctes pour les filtres
  const brands = await prisma.vehicleVersion.findMany({
    select: { brand: true },
    distinct: ['brand'],
    orderBy: { brand: 'asc' },
  }).then(results => results.map(r => r.brand).filter(Boolean))

  // Récupérer les versions avec filtres
  const result = await getVehicleVersions({
    brand: params.brand,
    model: params.model,
    year: params.year ? parseInt(params.year) : undefined,
  })

  const versions = result.success ? result.data : []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100 bg-clip-text text-transparent">
            Versions de véhicules
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 dark:text-slate-300 font-medium">
            Gérez les versions : masquez une version hors stock sans la supprimer
          </p>
        </div>
        <Link
          href="/admin/trading/vehicles/versions/new"
          className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl hover:shadow-[rgba(62,78,111,0.35)] transition-all duration-300"
        >
          <Plus className="h-4 w-4" />
          Nouvelle version
        </Link>
      </div>

      {/* Filtres */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm p-4">
        <form method="get" className="grid gap-4 md:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Marque
            </label>
            <select
              name="brand"
              defaultValue={params.brand || ''}
              className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm"
            >
              <option value="">Toutes les marques</option>
              {brands.map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Modèle
            </label>
            <input
              type="text"
              name="model"
              defaultValue={params.model || ''}
              placeholder="Filtrer par modèle..."
              className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Année
            </label>
            <input
              type="number"
              name="year"
              defaultValue={params.year || ''}
              placeholder="Filtrer par année..."
              className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="h-10 w-full rounded-lg bg-[#3E4E6F] text-white text-sm font-semibold hover:bg-[#2E3A5F] transition-colors"
            >
              Filtrer
            </button>
          </div>
        </form>
      </div>

      {/* Liste des versions */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-900">
              <tr>
                <th className="py-3 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Marque
                </th>
                <th className="py-3 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Modèle
                </th>
                <th className="py-3 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Année
                </th>
                <th className="py-3 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Version
                </th>
                <th className="py-3 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Prix de base
                </th>
                <th className="py-3 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Visibilité
                </th>
                <th className="py-3 px-6 text-right text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {versions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 px-6 text-center text-sm text-slate-500 dark:text-slate-400">
                    Aucune version trouvée
                  </td>
                </tr>
              ) : (
                versions.map((version) => (
                  <tr key={version.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                    <td className="py-4 px-6 text-sm font-medium text-slate-900 dark:text-slate-100">
                      {version.brand}
                    </td>
                    <td className="py-4 px-6 text-sm text-slate-700 dark:text-slate-300">
                      {version.model}
                    </td>
                    <td className="py-4 px-6 text-sm text-slate-700 dark:text-slate-300">
                      {version.year || '-'}
                    </td>
                    <td className="py-4 px-6 text-sm font-medium text-slate-900 dark:text-slate-100">
                      {version.version}
                    </td>
                    <td className="py-4 px-6 text-sm text-slate-700 dark:text-slate-300">
                      {new Intl.NumberFormat('fr-FR', {
                        style: 'currency',
                        currency: version.currency || 'USD',
                      }).format(version.basePrice)}
                    </td>
                    <td className="py-4 px-6">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        version.isActive
                          ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                      }`}>
                        {version.isActive ? 'Visible sur le site' : 'Masquée'}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <ToggleVersionVisibilityButton
                          versionId={version.id}
                          isActive={version.isActive}
                          versionName={`${version.brand} ${version.model} ${version.version}`}
                        />
                        <Link
                          href={`/admin/trading/vehicles/versions/${version.id}`}
                          className="p-2 text-slate-600 dark:text-slate-400 hover:text-[#3E4E6F] dark:hover:text-[#5A6A8F] transition-colors"
                          title="Éditer"
                        >
                          <Edit className="h-4 w-4" />
                        </Link>
                        <DuplicateVersionButton 
                          versionId={version.id} 
                          versionName={version.version}
                          brand={version.brand}
                          model={version.model}
                          year={version.year}
                        />
                        <DeleteVersionButton versionId={version.id} versionName={`${version.brand} ${version.model} ${version.version}`} />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
