'use client'

import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { getVehicleVersions } from '@/app/actions/vehicle-version'
import { VehicleVersionData } from '@/lib/vehicle-helpers'
import Link from 'next/link'
import { Plus } from 'lucide-react'

interface VersionSelectorProps {
  brand: string
  model: string
  selectedVersionId?: string | null
  onVersionChange: (versionId: string | null, version: VehicleVersionData | null) => void
  className?: string
  required?: boolean
  /** Libellés orientés « version principale » */
  primaryLabel?: boolean
}

export function VersionSelector({
  brand,
  model,
  selectedVersionId,
  onVersionChange,
  className = '',
  required = false,
  primaryLabel = false,
}: VersionSelectorProps) {
  const [versions, setVersions] = useState<VehicleVersionData[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pathname = usePathname()

  // Versions liées au modèle uniquement (pas à l'année)
  const createVersionHref =
    `/admin/trading/vehicles/versions/new?brand=${encodeURIComponent(brand)}` +
    `&model=${encodeURIComponent(model)}` +
    `&returnTo=${encodeURIComponent(pathname)}`

  useEffect(() => {
    if (!brand || !model) {
      setVersions([])
      onVersionChange(null, null)
      return
    }

    let cancelled = false

    const loadVersions = async () => {
      setLoading(true)
      setError(null)
      try {
        const result = await getVehicleVersions({
          brand,
          model,
          isActive: true,
        })

        if (cancelled) return

        if (result.success) {
          setVersions(result.data || [])
          if (selectedVersionId && !result.data?.find(v => v.id === selectedVersionId)) {
            onVersionChange(null, null)
          }
        } else {
          setError(result.error || 'Erreur lors du chargement des versions')
          setVersions([])
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err.message || 'Erreur lors du chargement des versions')
          setVersions([])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadVersions()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recharge uniquement marque/modèle
  }, [brand, model])

  const handleVersionSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const versionId = e.target.value
    if (versionId === '') {
      onVersionChange(null, null)
      return
    }

    const selectedVersion = versions.find(v => v.id === versionId)
    if (selectedVersion) {
      onVersionChange(versionId, selectedVersion)
    }
  }

  if (!brand || !model) {
    return (
      <div className={`space-y-2 ${className}`}>
        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
          {primaryLabel ? "Version principale" : "Version"}{" "}
          {required && <span className="text-red-500">*</span>}
        </label>
        <div className="text-sm text-slate-500 dark:text-slate-400">
          Veuillez d&apos;abord sélectionner une marque et un modèle
        </div>
      </div>
    )
  }

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-center justify-between">
        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
          {primaryLabel ? "Version principale" : "Version"}{" "}
          {required && <span className="text-red-500">*</span>}
        </label>
        <Link
          href={createVersionHref}
          className="text-xs text-[#3E4E6F] dark:text-[#5A6A8F] hover:underline flex items-center gap-1"
        >
          <Plus className="h-3 w-3" />
          Créer une version
        </Link>
      </div>
      
      {loading ? (
        <div className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 flex items-center justify-center">
          <span className="text-sm text-slate-500 dark:text-slate-400">Chargement...</span>
        </div>
      ) : error ? (
        <div className="text-sm text-red-500 dark:text-red-400">{error}</div>
      ) : (
        <>
          <select
            required={required}
            value={selectedVersionId || ''}
            onChange={handleVersionSelect}
            className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_1rem_center] bg-no-repeat"
          >
            <option value="">
              {required
                ? "Sélectionner la version principale..."
                : primaryLabel
                  ? "Choisir la version principale..."
                  : "Aucune version (saisie manuelle)"}
            </option>
            {versions.map((version) => (
              <option key={version.id} value={version.id}>
                {version.version}
                {selectedVersionId === version.id && primaryLabel ? " ★" : ""}
                {version.basePrice
                  ? ` - ${new Intl.NumberFormat('fr-FR', { style: 'currency', currency: version.currency || 'USD' }).format(version.basePrice)}`
                  : ''}
              </option>
            ))}
          </select>
          {primaryLabel && selectedVersionId && (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              Cette version est la principale : affichée par défaut côté client.
            </p>
          )}
          
          {versions.length === 0 && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Aucune version disponible pour {brand} {model}.
              <Link 
                href={createVersionHref}
                className="text-[#3E4E6F] dark:text-[#5A6A8F] hover:underline ml-1"
              >
                Créer une version
              </Link>
            </p>
          )}
        </>
      )}
    </div>
  )
}
