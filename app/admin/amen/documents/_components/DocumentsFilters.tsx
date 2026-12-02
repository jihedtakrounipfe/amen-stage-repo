"use client"

import { useState, useMemo } from "react"
import { Search, Filter, X, FileText } from "lucide-react"
import { DocumentType, DocumentVisibility } from "@prisma/client"

interface Document {
  id: string
  name: string
  type: DocumentType
  size: number | null
  visibility?: DocumentVisibility
  createdAt: Date | string
  user: {
    id: string
    email: string
    name: string | null
  } | null
  dossier: {
    id: string
  } | null
}

interface DocumentsFiltersProps {
  documents: Document[]
  onFilteredDocumentsChange?: (filtered: Document[]) => void
}

const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  PASSPORT: "Passeport",
  CIN: "Carte d'identitÃ©",
  CG: "Carte grise",
  BL: "Bill of Lading",
  OTHER: "Autre",
  CERTIFICAT_ORIGINE: "Certificat d'origine",
  CERTIFICAT_CONFORMITE: "Certificat de conformitÃ©",
  FACTURE_COMMERCIALE: "Facture commerciale",
  LISTE_COLISAGE: "Liste de colisage",
  CERTIFICAT_DOUANE: "Certificat douane",
  AWB: "AWB",
  CMR: "CMR",
}

export function DocumentsFilters({ documents, onFilteredDocumentsChange }: DocumentsFiltersProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedType, setSelectedType] = useState<string>("all")
  const [selectedClient, setSelectedClient] = useState<string>("all")
  const [selectedDossier, setSelectedDossier] = useState<string>("all")
  const [selectedDateRange, setSelectedDateRange] = useState<string>("all")
  const [selectedSizeRange, setSelectedSizeRange] = useState<string>("all")
  const [selectedVisibility, setSelectedVisibility] = useState<string>("all")
  const [showFilters, setShowFilters] = useState(false)

  const filteredDocuments = useMemo(() => {
    let filtered = documents.filter((doc) => {
      // Recherche par nom, client, dossier
      if (searchQuery) {
        const query = searchQuery.toLowerCase()
        const nameMatch = doc.name.toLowerCase().includes(query)
        const clientMatch = doc.user?.email?.toLowerCase().includes(query) || 
                          doc.user?.name?.toLowerCase().includes(query) || false
        const dossierMatch = doc.dossier?.id.toLowerCase().includes(query) || false
        
        if (!nameMatch && !clientMatch && !dossierMatch) {
          return false
        }
      }

      // Filtre par type
      if (selectedType !== "all" && doc.type !== selectedType) {
        return false
      }

      // Filtre par client
      if (selectedClient !== "all" && doc.user?.id !== selectedClient) {
        return false
      }

      // Filtre par dossier
      if (selectedDossier !== "all") {
        if (selectedDossier === "none" && doc.dossier !== null) {
          return false
        }
        if (selectedDossier !== "none" && doc.dossier?.id !== selectedDossier) {
          return false
        }
      }

      // Filtre par date
      if (selectedDateRange !== "all") {
        const docDate = new Date(doc.createdAt)
        const now = new Date()
        const daysAgo = parseInt(selectedDateRange)
        
        if (!isNaN(daysAgo)) {
          const dateLimit = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000)
          if (docDate < dateLimit) {
            return false
          }
        }
      }

      // Filtre par taille
      if (selectedSizeRange !== "all" && doc.size !== null) {
        const sizeMB = doc.size / (1024 * 1024)
        switch (selectedSizeRange) {
          case "small":
            if (sizeMB > 1) return false
            break
          case "medium":
            if (sizeMB <= 1 || sizeMB > 5) return false
            break
          case "large":
            if (sizeMB <= 5) return false
            break
        }
      }

      // Filtre par visibilitÃ©
      if (selectedVisibility !== "all" && doc.visibility) {
        if (selectedVisibility === "PRIVATE" && doc.visibility !== DocumentVisibility.PRIVATE) {
          return false
        }
        if (selectedVisibility === "COMPANY" && doc.visibility !== DocumentVisibility.COMPANY) {
          return false
        }
      }

      return true
    })

    if (onFilteredDocumentsChange) {
      onFilteredDocumentsChange(filtered)
    }

    return filtered
  }, [
    documents,
    searchQuery,
    selectedType,
    selectedClient,
    selectedDossier,
    selectedDateRange,
    selectedSizeRange,
    selectedVisibility,
    onFilteredDocumentsChange,
  ])

  const clients = Array.from(
    new Map(documents.map((d) => [d.user?.id, d.user])).entries()
  )
    .filter(([id]) => id)
    .map(([id, user]) => ({ id: id!, user: user! }))
    .sort((a, b) => (a.user.email || "").localeCompare(b.user.email || ""))

  const dossiers = Array.from(
    new Map(documents.filter((d) => d.dossier).map((d) => [d.dossier?.id, d.dossier])).entries()
  )
    .filter(([id]) => id)
    .map(([id, dossier]) => ({ id: id!, dossier: dossier! }))

  const documentTypes = Object.values(DocumentType).sort()

  const hasActiveFilters =
    selectedType !== "all" ||
    selectedClient !== "all" ||
    selectedDossier !== "all" ||
    selectedDateRange !== "all" ||
    selectedSizeRange !== "all" ||
    selectedVisibility !== "all" ||
    searchQuery

  const activeFiltersCount = [
    selectedType !== "all",
    selectedClient !== "all",
    selectedDossier !== "all",
    selectedDateRange !== "all",
    selectedSizeRange !== "all",
    selectedVisibility !== "all",
  ].filter(Boolean).length

  const resetFilters = () => {
    setSearchQuery("")
    setSelectedType("all")
    setSelectedClient("all")
    setSelectedDossier("all")
    setSelectedDateRange("all")
    setSelectedSizeRange("all")
    setSelectedVisibility("all")
  }

  return (
    <div className="space-y-4">
      {/* Barre de recherche et filtres */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {/* Champ de recherche */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            placeholder="Rechercher par nom, client ou dossier..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
          />
        </div>

        {/* Bouton filtres */}
        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border transition-all ${
            showFilters || hasActiveFilters
              ? "border-[rgba(46,58,95,0.4)] dark:border-[rgba(62,78,111,0.5)] bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.2)] text-amen-primary-dark dark:text-amen-primary-light"
              : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600"
          }`}
        >
          <Filter className="h-4 w-4" />
          <span className="text-sm font-medium">Filtres</span>
          {activeFiltersCount > 0 && (
            <span className="ml-1 px-1.5 py-0.5 text-xs font-semibold bg-amen-primary dark:bg-amen-primary-light text-white rounded-full">
              {activeFiltersCount}
            </span>
          )}
        </button>

        {/* RÃ©initialiser les filtres */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-600 transition-all"
          >
            <X className="h-4 w-4" />
            <span className="text-sm font-medium">RÃ©initialiser</span>
          </button>
        )}
      </div>

      {/* Panneau de filtres */}
      {showFilters && (
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Filtre type */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                Type de document
              </label>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_0.75rem_center] bg-no-repeat"
              >
                <option value="all">Tous les types</option>
                {documentTypes.map((type) => (
                  <option key={type} value={type}>
                    {DOCUMENT_TYPE_LABELS[type]}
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
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_0.75rem_center] bg-no-repeat"
              >
                <option value="all">Tous les clients</option>
                {clients.map(({ id, user }) => (
                  <option key={id} value={id}>
                    {user.name || user.email}
                  </option>
                ))}
              </select>
            </div>

            {/* Filtre dossier */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                Dossier
              </label>
              <select
                value={selectedDossier}
                onChange={(e) => setSelectedDossier(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_0.75rem_center] bg-no-repeat"
              >
                <option value="all">Tous les dossiers</option>
                <option value="none">Sans dossier</option>
                {dossiers.map(({ id }) => (
                  <option key={id} value={id}>
                    {id.slice(0, 8)}...
                  </option>
                ))}
              </select>
            </div>

            {/* Filtre date */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                Date de crÃ©ation
              </label>
              <select
                value={selectedDateRange}
                onChange={(e) => setSelectedDateRange(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_0.75rem_center] bg-no-repeat"
              >
                <option value="all">Toutes les dates</option>
                <option value="7">7 derniers jours</option>
                <option value="30">30 derniers jours</option>
                <option value="90">3 derniers mois</option>
                <option value="365">1 an</option>
              </select>
            </div>

            {/* Filtre taille */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                Taille
              </label>
              <select
                value={selectedSizeRange}
                onChange={(e) => setSelectedSizeRange(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_0.75rem_center] bg-no-repeat"
              >
                <option value="all">Toutes les tailles</option>
                <option value="small">Petit (&lt; 1 MB)</option>
                <option value="medium">Moyen (1-5 MB)</option>
                <option value="large">Grand (&gt; 5 MB)</option>
              </select>
            </div>

            {/* Filtre visibilitÃ© */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                VisibilitÃ©
              </label>
              <select
                value={selectedVisibility}
                onChange={(e) => setSelectedVisibility(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none appearance-none bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iIzY3NzE4MCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] dark:bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTIiIGhlaWdodD0iOCIgdmlld0JveD0iMCAwIDEyIDgiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxwYXRoIGQ9Ik0xIDFMNiA2TDExIDEiIHN0cm9rZT0iI2YxZjVmOSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KPC9zdmc+')] bg-[length:12px_8px] bg-[right_0.75rem_center] bg-no-repeat"
              >
                <option value="all">Tous les documents</option>
                <option value="PRIVATE">Privé</option>
                <option value="COMPANY">Entreprise</option>
              </select>
            </div>
          </div>

          {/* RÃ©sultats du filtrage */}
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {filteredDocuments.length} document{filteredDocuments.length > 1 ? "s" : ""} trouvÃ©
              {filteredDocuments.length !== documents.length && ` sur ${documents.length}`}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

