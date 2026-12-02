"use client"

import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Search, X } from "lucide-react"
import Link from "next/link"
import { DossierStep, RegimeType, DossierStatus } from "@prisma/client"

interface SearchAndFiltersProps {
  searchQuery?: string
  stepFilter?: DossierStep
  regimeFilter?: RegimeType
  statusFilter?: DossierStatus
  filterType?: string
  stepCounts: number[]
  regimeCounts: number[]
  statusCounts: number[]
  stepColors: Record<DossierStep, string>
  regimeColors: Record<RegimeType, string>
  statusColors: Record<DossierStatus, string>
}

export function SearchAndFilters({
  searchQuery,
  stepFilter,
  regimeFilter,
  statusFilter,
  filterType,
  stepCounts,
  regimeCounts,
  statusCounts,
  stepColors,
  regimeColors,
  statusColors,
}: SearchAndFiltersProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [search, setSearch] = useState(searchQuery || "")

  useEffect(() => {
    setSearch(searchQuery || "")
  }, [searchQuery])

  const buildUrl = (updates: {
    step?: string | null
    regime?: string | null
    status?: string | null
    search?: string | null
    filter?: string | null
  }) => {
    const params = new URLSearchParams()
    
    // Apply updates
    if (updates.step !== undefined) {
      if (updates.step) params.set("step", updates.step)
    } else if (stepFilter) {
      params.set("step", stepFilter)
    }
    
    if (updates.regime !== undefined) {
      if (updates.regime) params.set("regime", updates.regime)
    } else if (regimeFilter) {
      params.set("regime", regimeFilter)
    }
    
    if (updates.status !== undefined) {
      if (updates.status) params.set("status", updates.status)
    } else if (statusFilter) {
      params.set("status", statusFilter)
    }
    
    if (updates.search !== undefined) {
      if (updates.search) params.set("search", updates.search)
    } else if (searchQuery) {
      params.set("search", searchQuery)
    }
    
    if (updates.filter !== undefined) {
      if (updates.filter) params.set("filter", updates.filter)
    } else if (filterType) {
      params.set("filter", filterType)
    }
    
    return `/admin/amen/dossiers?${params.toString()}`
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const url = buildUrl({ search: search || null })
    router.push(url)
  }

  const clearSearch = () => {
    setSearch("")
    const url = buildUrl({ search: null })
    router.push(url)
  }

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <form onSubmit={handleSearchSubmit} className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-amen-text-light dark:text-slate-400" />
        <Input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher par client, email, marque ou modèle..."
          className="pl-10 pr-10 h-10 bg-white dark:bg-slate-800 border-amen-gray-dark dark:border-slate-600 text-amen-text-dark dark:text-slate-100 placeholder:text-amen-text-soft dark:placeholder:text-slate-500"
        />
        {search && (
          <button
            type="button"
            onClick={clearSearch}
            className="absolute right-3 top-1/2 transform -translate-y-1/2"
          >
            <X className="h-4 w-4 text-amen-text-light dark:text-slate-400 hover:text-amen-text-dark dark:hover:text-slate-200 cursor-pointer" />
          </button>
        )}
      </form>

      {/* Compact Filters Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Step Filter */}
        <div>
          <label className="text-xs font-medium text-amen-text-dark dark:text-slate-100 mb-1.5 block">Étape</label>
          <select
            value={stepFilter || ""}
            onChange={(e) => {
              const url = buildUrl({ step: e.target.value || null })
              router.push(url)
            }}
            className="w-full h-9 px-3 text-sm bg-white dark:bg-slate-800 border border-amen-gray-dark dark:border-slate-600 rounded-lg text-amen-text-dark dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amen-primary focus:border-amen-primary"
          >
            <option value="">Toutes les étapes</option>
            {Object.values(DossierStep).map((step, index) => (
              <option key={step} value={step}>
                {step} ({stepCounts[index]})
              </option>
            ))}
          </select>
        </div>

        {/* Regime Filter */}
        <div>
          <label className="text-xs font-medium text-amen-text-dark dark:text-slate-100 mb-1.5 block">Régime</label>
          <select
            value={regimeFilter || ""}
            onChange={(e) => {
              const url = buildUrl({ regime: e.target.value || null })
              router.push(url)
            }}
            className="w-full h-9 px-3 text-sm bg-white dark:bg-slate-800 border border-amen-gray-dark dark:border-slate-600 rounded-lg text-amen-text-dark dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amen-primary focus:border-amen-primary"
          >
            <option value="">Tous les régimes</option>
            {Object.values(RegimeType).map((regime, index) => (
              <option key={regime} value={regime}>
                {regime === RegimeType.ELECTRIC_HYBRID ? "Électrique/Hybride" : 
                 regime === RegimeType.FAMILLE ? "Voiture FAMILLE" : regime} ({regimeCounts[index]})
              </option>
            ))}
          </select>
        </div>

        {/* Status Filter */}
        <div>
          <label className="text-xs font-medium text-amen-text-dark dark:text-slate-100 mb-1.5 block">Statut</label>
          <select
            value={statusFilter || ""}
            onChange={(e) => {
              const url = buildUrl({ status: e.target.value || null })
              router.push(url)
            }}
            className="w-full h-9 px-3 text-sm bg-white dark:bg-slate-800 border border-amen-gray-dark dark:border-slate-600 rounded-lg text-amen-text-dark dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amen-primary focus:border-amen-primary"
          >
            <option value="">Tous les statuts</option>
            {Object.values(DossierStatus).map((status, index) => (
              <option key={status} value={status}>
                {status} ({statusCounts[index]})
              </option>
            ))}
          </select>
        </div>

        {/* Quick Actions */}
        <div className="flex items-end gap-2">
          <Link
            href="/admin/amen/dossiers"
            className="flex-1 h-9 px-3 flex items-center justify-center text-sm bg-amen-primary hover:bg-amen-primary-dark text-white rounded-lg transition-colors"
          >
            Réinitialiser
          </Link>
        </div>
      </div>

      {/* Active Filters Display */}
      {(stepFilter || regimeFilter || statusFilter || searchQuery || filterType) && (
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-amen-gray-dark dark:border-slate-700">
          <span className="text-xs text-amen-text-light dark:text-slate-400">Filtres actifs:</span>
          {searchQuery && (
            <Badge className="bg-amen-primary/10 dark:bg-amen-primary/20 text-amen-primary border-amen-primary/30 dark:border-amen-primary/50 text-xs">
              Recherche: {searchQuery}
              <Link
                href={buildUrl({ search: null })}
                className="ml-1.5 hover:text-amen-primary-dark"
              >
                <X className="h-3 w-3 inline" />
              </Link>
            </Badge>
          )}
          {stepFilter && (
            <Badge className={stepColors[stepFilter] + " text-xs"}>
              Étape: {stepFilter}
              <Link
                href={buildUrl({ step: null })}
                className="ml-1.5"
              >
                <X className="h-3 w-3 inline" />
              </Link>
            </Badge>
          )}
          {regimeFilter && (
            <Badge className={regimeColors[regimeFilter] + " text-xs"}>
              Régime: {regimeFilter === RegimeType.ELECTRIC_HYBRID ? "Électrique/Hybride" : 
                       regimeFilter === RegimeType.FAMILLE ? "Voiture FAMILLE" : regimeFilter}
              <Link
                href={buildUrl({ regime: null })}
                className="ml-1.5"
              >
                <X className="h-3 w-3 inline" />
              </Link>
            </Badge>
          )}
          {statusFilter && (
            <Badge className={statusColors[statusFilter] + " text-xs"}>
              Statut: {statusFilter}
              <Link
                href={buildUrl({ status: null })}
                className="ml-1.5"
              >
                <X className="h-3 w-3 inline" />
              </Link>
            </Badge>
          )}
          {filterType === "new" && (
            <Badge className="bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border-blue-300 dark:border-blue-700 text-xs">
              Nouveaux
              <Link
                href={buildUrl({ filter: null })}
                className="ml-1.5"
              >
                <X className="h-3 w-3 inline" />
              </Link>
            </Badge>
          )}
        </div>
      )}
    </div>
  )
}
