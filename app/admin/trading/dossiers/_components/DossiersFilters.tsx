"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { Search, Filter, X, FileText, ExternalLink } from "lucide-react"
import { DossierStatus } from "@prisma/client"

interface Dossier {
  id: string
  status: DossierStatus
  updatedAt: Date
  userId: string
  user: { email: string } | null
  vehicle: { brand: string; model: string } | null
  documents: { id: string }[]
}

interface DossiersFiltersProps {
  dossiers: Dossier[]
}

function getStatusBadgeClass(status: DossierStatus): string {
  const baseClasses = "inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold border"
  
  switch (status) {
    case DossierStatus.NOUVEAU:
      return `${baseClasses} bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800`
    case DossierStatus.EN_COURS:
      return `${baseClasses} bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300 border-yellow-200 dark:border-yellow-800`
    case DossierStatus.SOURCING:
      return `${baseClasses} bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800`
    case DossierStatus.ACHAT:
      return `${baseClasses} bg-[rgba(46,58,95,0.15)] dark:bg-[rgba(62,78,111,0.2)] text-[#2E3A5F] dark:text-[#5A6A8F] border-[rgba(46,58,95,0.3)] dark:border-[rgba(62,78,111,0.4)]`
    case DossierStatus.TRANSPORT:
      return `${baseClasses} bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800`
    case DossierStatus.DOUANE:
      return `${baseClasses} bg-pink-100 dark:bg-pink-900/30 text-pink-700 dark:text-pink-300 border-pink-200 dark:border-pink-800`
    case DossierStatus.VALIDE:
      return `${baseClasses} bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border-green-200 dark:border-green-800`
    case DossierStatus.LIVRE:
      return `${baseClasses} bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800`
    default:
      return `${baseClasses} bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-600`
  }
}

export function DossiersFilters({ dossiers }: DossiersFiltersProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedStatus, setSelectedStatus] = useState<string>("all")
  const [selectedClient, setSelectedClient] = useState<string>("all")
  const [selectedVehicle, setSelectedVehicle] = useState<string>("all")
  const [showFilters, setShowFilters] = useState(false)

  const filteredDossiers = useMemo(() => {
    return dossiers.filter((dossier) => {
      // Recherche textuelle : ID, email client, marque/modèle véhicule
      if (searchQuery) {
        const query = searchQuery.toLowerCase()
        const idMatch = dossier.id.toLowerCase().includes(query)
        const emailMatch = dossier.user?.email?.toLowerCase().includes(query) ?? false
        const vehicleMatch = dossier.vehicle 
          ? `${dossier.vehicle.brand} ${dossier.vehicle.model}`.toLowerCase().includes(query)
          : false
        
        if (!idMatch && !emailMatch && !vehicleMatch) {
          return false
        }
      }

      // Filtre par statut
      if (selectedStatus !== "all" && dossier.status !== selectedStatus) {
        return false
      }

      // Filtre par client
      if (selectedClient !== "all") {
        if (selectedClient === "null" && dossier.user !== null) {
          return false
        }
        if (selectedClient !== "null" && dossier.user?.email !== selectedClient) {
          return false
        }
      }

      // Filtre par véhicule (marque)
      if (selectedVehicle !== "all") {
        if (selectedVehicle === "null" && dossier.vehicle !== null) {
          return false
        }
        if (selectedVehicle !== "null" && dossier.vehicle?.brand !== selectedVehicle) {
          return false
        }
      }

      return true
    })
  }, [dossiers, searchQuery, selectedStatus, selectedClient, selectedVehicle])

  // Extraire les valeurs uniques pour les filtres
  const statuses = Array.from(new Set(dossiers.map((d) => d.status))).sort()
  const clients = Array.from(
    new Set(dossiers.map((d) => d.user?.email).filter(Boolean))
  ).sort() as string[]
  const vehicleBrands = Array.from(
    new Set(dossiers.map((d) => d.vehicle?.brand).filter(Boolean))
  ).sort() as string[]

  const hasActiveFilters =
    selectedStatus !== "all" ||
    selectedClient !== "all" ||
    selectedVehicle !== "all" ||
    searchQuery

  const activeFiltersCount = [
    selectedStatus !== "all",
    selectedClient !== "all",
    selectedVehicle !== "all",
  ].filter(Boolean).length

  return (
    <div className="space-y-4">
      {/* Barre de recherche et filtres */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {/* Champ de recherche */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            placeholder="Rechercher par ID, client ou véhicule..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          />
        </div>

        {/* Bouton filtres */}
        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border transition-all ${
            showFilters || hasActiveFilters
              ? "border-[rgba(46,58,95,0.4)] dark:border-[rgba(62,78,111,0.5)] bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.2)] text-[#2E3A5F] dark:text-[#5A6A8F]"
              : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600"
          }`}
        >
          <Filter className="h-4 w-4" />
          <span className="text-sm font-medium">Filtres</span>
          {activeFiltersCount > 0 && (
            <span className="ml-1 px-1.5 py-0.5 text-xs font-semibold bg-[#3E4E6F] dark:bg-[#5A6A8F] text-white rounded-full">
              {activeFiltersCount}
            </span>
          )}
        </button>

        {/* Réinitialiser les filtres */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery("")
              setSelectedStatus("all")
              setSelectedClient("all")
              setSelectedVehicle("all")
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600 transition-all"
          >
            <X className="h-4 w-4" />
            <span className="text-sm font-medium">Réinitialiser</span>
          </button>
        )}
      </div>

      {/* Panneau de filtres */}
      {showFilters && (
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Filtre statut */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                Statut
              </label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_0.75rem_center] bg-no-repeat"
              >
                <option value="all">Tous les statuts</option>
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            {/* Filtre client */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                Client
              </label>
              <select
                value={selectedClient}
                onChange={(e) => setSelectedClient(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_0.75rem_center] bg-no-repeat"
              >
                <option value="all">Tous les clients</option>
                <option value="null">Sans client</option>
                {clients.map((client) => (
                  <option key={client} value={client}>
                    {client}
                  </option>
                ))}
              </select>
            </div>

            {/* Filtre véhicule */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                Véhicule (Marque)
              </label>
              <select
                value={selectedVehicle}
                onChange={(e) => setSelectedVehicle(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_0.75rem_center] bg-no-repeat"
              >
                <option value="all">Toutes les marques</option>
                <option value="null">Sans véhicule</option>
                {vehicleBrands.map((brand) => (
                  <option key={brand} value={brand}>
                    {brand}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Résultats du filtrage */}
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {filteredDossiers.length} dossier{filteredDossiers.length > 1 ? "s" : ""} trouvé
              {filteredDossiers.length !== dossiers.length && ` sur ${dossiers.length}`}
            </p>
          </div>
        </div>
      )}

      {/* Tableau des dossiers */}
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="flex items-center gap-2.5 text-lg font-semibold text-slate-900 dark:text-slate-100">
            <div className="p-1.5 bg-gradient-to-br from-[#3E4E6F] to-[#5A6A8F] dark:from-[#5A6A8F] dark:to-[#3E4E6F] rounded-lg">
              <FileText className="h-4 w-4 text-white" />
            </div>
            Liste des dossiers
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50">
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">ID</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Client</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Véhicule</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Statut</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Documents</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">MAJ</th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-slate-800 divide-y divide-slate-100 dark:divide-slate-700">
              {filteredDossiers.map((d) => (
                <tr 
                  key={d.id} 
                  className="transition-all duration-150 hover:bg-gradient-to-r hover:from-[rgba(46,58,95,0.1)] hover:to-[rgba(46,58,95,0.08)] dark:hover:from-[rgba(62,78,111,0.2)] dark:hover:to-[rgba(62,78,111,0.15)] group"
                >
                  <td className="py-4 px-6">
                    <code className="text-xs font-mono text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-700 px-2 py-1 rounded border border-slate-200 dark:border-slate-600">
                      {d.id.slice(0, 10)}...
                    </code>
                  </td>
                  <td className="py-4 px-6">
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {d.user?.email ?? d.userId}
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    <span className="text-sm text-slate-600 dark:text-slate-300">
                      {d.vehicle ? (
                        <span className="font-medium">{d.vehicle.brand} {d.vehicle.model}</span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500 italic">-</span>
                      )}
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    <span className={getStatusBadgeClass(d.status)}>
                      {d.status}
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    <span className="text-sm text-slate-600 dark:text-slate-300 font-medium">
                      {d.documents.length}
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    <span className="text-sm text-slate-600 dark:text-slate-300">
                      {new Date(d.updatedAt).toLocaleDateString("fr-FR", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    <Link href={`/admin/trading/dossiers/${d.id}`}>
                      <button className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[rgba(46,58,95,0.3)] dark:border-[rgba(62,78,111,0.4)] rounded-lg bg-white dark:bg-slate-700 hover:bg-gradient-to-r hover:from-[rgba(46,58,95,0.1)] hover:to-[rgba(46,58,95,0.15)] dark:hover:from-[rgba(62,78,111,0.2)] dark:hover:to-[rgba(62,78,111,0.25)] hover:border-[rgba(46,58,95,0.4)] dark:hover:border-[rgba(62,78,111,0.5)] hover:text-[#2E3A5F] dark:hover:text-[#5A6A8F] text-slate-700 dark:text-slate-200 transition-all duration-200 shadow-sm hover:shadow">
                        <ExternalLink className="h-3.5 w-3.5" />
                        Ouvrir
                      </button>
                    </Link>
                  </td>
                </tr>
              ))}
              {!filteredDossiers.length ? (
                <tr>
                  <td className="py-12 text-center text-slate-400 dark:text-slate-500" colSpan={7}>
                    <div className="flex flex-col items-center gap-2">
                      <FileText className="h-8 w-8 text-slate-300 dark:text-slate-600" />
                      <p className="text-sm font-medium">Aucun dossier trouvé</p>
                    </div>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}


