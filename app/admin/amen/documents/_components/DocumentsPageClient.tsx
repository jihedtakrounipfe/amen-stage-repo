"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Upload, Lock, Building2, FileText, List, Grid3x3, ListChecks, Plus, FolderTree as FolderTreeIcon, X } from "lucide-react"
import { DocumentsTable } from "./DocumentsTable"
import { DocumentsGrid } from "./DocumentsGrid"
import { DocumentsCompact } from "./DocumentsCompact"
import { FolderTree } from "./FolderTree"
import { FolderBreadcrumb } from "./FolderBreadcrumb"
import { DocumentSelectionProvider, DocumentMultiActions } from "./DocumentSelector"
import { createFolder } from "@/app/actions/folder"
import { toast } from "sonner"
import { DocumentType, DocumentVisibility, FolderVisibility, BusinessUnit } from "@prisma/client"
import { DragDropOverlay } from "./DragDropOverlay"
import { DocumentsSearch } from "./DocumentsSearch"

type ViewMode = "list" | "grid" | "compact"

interface Document {
  id: string
  name: string
  type: DocumentType
  size: number | null
  mimeType: string | null
  url: string
  visibility?: DocumentVisibility
  createdAt: string
  user: {
    id: string
    email: string
    name: string | null
  } | null
  dossier: {
    id: string
  } | null
}

interface Subfolder {
  id: string
  name: string
  visibility: string
  _count: {
    documents: number
    children: number
  }
}

interface DocumentsPageClientProps {
  documents: Document[]
  allDocuments: Document[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
  searchParams: {
    page?: string
    limit?: string
    type?: string
    search?: string
    dossierId?: string
    folderId?: string
    userId?: string
    dateFrom?: string
    dateTo?: string
    visibility?: string
  }
  subfolders?: Subfolder[]
}

export function DocumentsPageClient({
  documents,
  allDocuments,
  pagination,
  searchParams,
  subfolders = [],
}: DocumentsPageClientProps) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const activeTab = searchParams.visibility || "COMPANY"
  const currentFolderId = searchParams.folderId || null
  
  // GÃ©rer le mode d'affichage avec localStorage (initialisÃ© aprÃ¨s le montage pour Ã©viter l'erreur d'hydratation)
  const [viewMode, setViewMode] = useState<ViewMode>("list")
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("documents-view-mode") as ViewMode
      if (saved && ["list", "grid", "compact"].includes(saved)) {
        setViewMode(saved)
      }
    }
  }, [])

  useEffect(() => {
    if (mounted && typeof window !== "undefined") {
      localStorage.setItem("documents-view-mode", viewMode)
    }
  }, [viewMode, mounted])

  // Raccourcis clavier
  useEffect(() => {
    if (!mounted) return

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+K : recherche rapide (focus sur le champ de recherche)
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault()
        const searchInput = document.querySelector('input[type="text"][placeholder*="Rechercher"]') as HTMLInputElement
        if (searchInput) {
          searchInput.focus()
        }
      }

      // Ctrl+N : nouveau dossier
      if ((e.ctrlKey || e.metaKey) && e.key === "n") {
        e.preventDefault()
        setCreatingFolder(true)
      }

      // Delete : supprimer les Ã©lÃ©ments sÃ©lectionnÃ©s (gÃ©rÃ© par DocumentSelector)
      if (e.key === "Delete" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        // La suppression sera gÃ©rÃ©e par DocumentSelector
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [mounted, setCreatingFolder])

  const handleTabChange = (visibility: string) => {
    const params = new URLSearchParams(window.location.search)
    params.set("visibility", visibility)
    params.delete("page") // Reset Ã  la page 1 lors du changement d'onglet
    router.push(`/admin/amen/documents?${params.toString()}`)
  }

  const handlePageChange = (newPage: number) => {
    const params = new URLSearchParams(window.location.search)
    params.set("page", newPage.toString())
    router.push(`/admin/amen/documents?${params.toString()}`)
  }


  return (
    <DocumentSelectionProvider>
      <div className="h-full w-full space-y-6 p-4 md:p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-800 via-amen-primary to-slate-800 dark:from-slate-100 dark:via-amen-primary-light dark:to-slate-100 bg-clip-text text-transparent">
            Documents
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 font-medium">
            Gestion des documents clients
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* SÃ©lecteur de mode d'affichage */}
          <div className="flex items-center gap-1 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 p-1">
            <button
              onClick={() => setViewMode("list")}
              className={`p-2 rounded transition-colors ${
                (!mounted || viewMode === "list")
                  ? "bg-amen-primary dark:bg-amen-primary-light text-white"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-600"
              }`}
              title="Vue liste"
            >
              <List className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode("grid")}
              className={`p-2 rounded transition-colors ${
                (mounted && viewMode === "grid")
                  ? "bg-amen-primary dark:bg-amen-primary-light text-white"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-600"
              }`}
              title="Vue grille"
            >
              <Grid3x3 className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode("compact")}
              className={`p-2 rounded transition-colors ${
                (mounted && viewMode === "compact")
                  ? "bg-amen-primary dark:bg-amen-primary-light text-white"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-600"
              }`}
              title="Vue compacte"
            >
              <ListChecks className="h-4 w-4" />
            </button>
          </div>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-amen-primary hover:bg-amen-primary-dark dark:bg-amen-primary-light dark:hover:bg-amen-primary-dark rounded-lg transition-colors"
            title="TÃ©lÃ©verser des fichiers"
          >
            <Upload className="h-4 w-4" />
            TÃ©lÃ©verser
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.gif,.webp"
            onChange={async (e) => {
              const files = e.target.files
              if (files && files.length > 0) {
                const { uploadAmenDocument } = await import("@/app/actions/amen-document")
                const { validateFile } = await import("@/lib/document-constants")
                
                for (const file of Array.from(files)) {
                  const validation = validateFile(file)
                  if (!validation.valid) {
                    toast.error(`"${file.name}": ${validation.error}`)
                    continue
                  }
                  
                  const fileFormData = new FormData()
                  fileFormData.append("file", file)
                  fileFormData.append("type", "OTHER")
                  fileFormData.append("name", file.name)
                  fileFormData.append("visibility", activeTab === "COMPANY" ? DocumentVisibility.COMPANY : DocumentVisibility.PRIVATE)
                  if (currentFolderId) {
                    fileFormData.append("folderId", currentFolderId)
                  }
                  
                  const result = await uploadAmenDocument(fileFormData)
                  if (result.error) {
                    toast.error(`Erreur lors de l'upload de "${file.name}": ${result.error}`)
                  } else {
                    toast.success(`"${file.name}" uploadé avec succès`)
                  }
                }
                
                router.refresh()
                
                // Reset input
                if (fileInputRef.current) {
                  fileInputRef.current.value = ""
                }
              }
            }}
          />
        </div>
      </div>

      {/* Onglets de visibilitÃ© */}
      <div className="border-b border-slate-200 dark:border-slate-700">
        <nav className="flex space-x-1" aria-label="Tabs">
          <button
            onClick={() => handleTabChange("COMPANY")}
            className={`group relative min-w-0 flex-1 overflow-hidden py-4 px-4 text-sm font-medium text-center hover:bg-slate-50 dark:hover:bg-slate-800 focus:z-10 transition-colors ${
              activeTab === "COMPANY"
                ? "border-b-2 border-blue-500 dark:border-blue-400 text-blue-600 dark:text-blue-400 bg-slate-50 dark:bg-slate-800"
                : "border-b-2 border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              <Building2 className="h-4 w-4" />
              <span>Entreprise</span>
              <span
                className={`ml-2 py-0.5 px-2 text-xs rounded-full ${
                  activeTab === "COMPANY"
                    ? "bg-blue-500 dark:bg-blue-400 text-white"
                    : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400"
                }`}
              >
                {allDocuments.filter((d) => d.visibility === DocumentVisibility.COMPANY).length}
              </span>
            </div>
          </button>
          <button
            onClick={() => handleTabChange("PRIVATE")}
            className={`group relative min-w-0 flex-1 overflow-hidden py-4 px-4 text-sm font-medium text-center hover:bg-slate-50 dark:hover:bg-slate-800 focus:z-10 transition-colors ${
              activeTab === "PRIVATE"
                ? "border-b-2 border-amber-500 dark:border-amber-400 text-amber-600 dark:text-amber-400 bg-slate-50 dark:bg-slate-800"
                : "border-b-2 border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              <Lock className="h-4 w-4" />
              <span>Privé</span>
              <span
                className={`ml-2 py-0.5 px-2 text-xs rounded-full ${
                  activeTab === "PRIVATE"
                    ? "bg-amber-500 dark:bg-amber-400 text-white"
                    : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400"
                }`}
              >
                {allDocuments.filter((d) => d.visibility === DocumentVisibility.PRIVATE).length}
              </span>
            </div>
          </button>
        </nav>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 relative">
        {/* Overlay pour mobile */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
        
        {/* Sidebar avec arborescence des dossiers */}
        <div className={`lg:col-span-1 ${
          sidebarOpen 
            ? 'fixed left-0 top-0 h-full w-80 z-50 lg:relative lg:h-auto lg:w-auto lg:z-auto' 
            : 'hidden lg:block'
        }`}>
          <div className={`h-full lg:h-auto overflow-y-auto lg:overflow-visible border-r lg:border-r-0 lg:border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 lg:rounded-xl shadow-sm lg:shadow-sm p-4 lg:sticky lg:top-6`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Dossiers</h2>
              <button
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition-colors"
                aria-label="Fermer le panneau des dossiers"
              >
                <X className="h-4 w-4 text-slate-500" />
              </button>
            </div>
            <FolderTree 
              currentFolderId={currentFolderId} 
              visibilityFilter={activeTab === "COMPANY" ? FolderVisibility.COMPANY : FolderVisibility.PRIVATE}
            />
          </div>
        </div>

        {/* Contenu principal */}
        <div className="lg:col-span-3 space-y-6">
          {/* Breadcrumb et bouton d'ajout de dossier */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-1">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                aria-label="Afficher le panneau des dossiers"
              >
                <FolderTreeIcon className="h-5 w-5 text-slate-600 dark:text-slate-400" />
              </button>
              {currentFolderId && <FolderBreadcrumb currentFolderId={currentFolderId} />}
            </div>
            <button
              onClick={async () => {
                if (creatingFolder) return
                setCreatingFolder(true)
                try {
                  const timestamp = new Date().toLocaleString('fr-FR', { 
                    day: '2-digit', 
                    month: '2-digit', 
                    hour: '2-digit', 
                    minute: '2-digit' 
                  })
                  const defaultName = `Nouveau dossier ${timestamp}`
                  
                  const defaultVisibility = activeTab === "COMPANY" 
                    ? FolderVisibility.COMPANY 
                    : activeTab === "PRIVATE" 
                    ? FolderVisibility.PRIVATE 
                    : FolderVisibility.COMPANY

                  const result = await createFolder({
                    name: defaultName,
                    parentId: currentFolderId,
                    visibility: defaultVisibility,
                    businessUnit: BusinessUnit.AMEN,
                  })

                  if (result.success) {
                    toast.success("Dossier crÃ©Ã© avec succÃ¨s")
                    router.refresh()
                  } else {
                    toast.error(result.error || "Erreur lors de la création du dossier")
                  }
                } catch (error: any) {
                  toast.error(error.message || "Erreur inattendue")
                } finally {
                  setCreatingFolder(false)
                }
              }}
              disabled={creatingFolder}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-amen-primary hover:bg-amen-primary-dark dark:bg-amen-primary-light dark:hover:bg-amen-primary-dark rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title="CrÃ©er un dossier dans le rÃ©pertoire actif"
            >
              <Plus className="h-4 w-4" />
              {creatingFolder ? "Création..." : "Nouveau dossier"}
            </button>
          </div>

          {/* Recherche */}
          <DocumentsSearch />

          {/* Actions multiples */}
          <DocumentMultiActions />

          {/* Affichage selon le mode sÃ©lectionnÃ© */}
          {mounted ? (
            <>
              {viewMode === "list" && (
                <DocumentsTable 
                  documents={documents} 
                  folderId={currentFolderId}
                  subfolders={subfolders}
                  defaultVisibility={activeTab === "COMPANY" ? DocumentVisibility.COMPANY : DocumentVisibility.PRIVATE}
                />
              )}
              {viewMode === "grid" && (
                <DocumentsGrid 
                  documents={documents} 
                  folderId={currentFolderId}
                  subfolders={subfolders}
                  defaultVisibility={activeTab === "COMPANY" ? DocumentVisibility.COMPANY : DocumentVisibility.PRIVATE}
                />
              )}
              {viewMode === "compact" && (
                <DocumentsCompact 
                  documents={documents} 
                  folderId={currentFolderId}
                  subfolders={subfolders}
                  defaultVisibility={activeTab === "COMPANY" ? DocumentVisibility.COMPANY : DocumentVisibility.PRIVATE}
                />
              )}
            </>
          ) : (
            // Rendu initial cÃ´tÃ© serveur (toujours liste pour Ã©viter l'erreur d'hydratation)
            <DocumentsTable 
              documents={documents} 
              folderId={currentFolderId}
              subfolders={subfolders}
              defaultVisibility={activeTab === "COMPANY" ? DocumentVisibility.COMPANY : DocumentVisibility.PRIVATE}
            />
          )}
        </div>
      </div>

      {/* Overlay de drag and drop (style Google Drive) */}
      <DragDropOverlay
        folderId={currentFolderId}
        defaultVisibility={activeTab === "COMPANY" ? DocumentVisibility.COMPANY : DocumentVisibility.PRIVATE}
        onUploadComplete={() => {
          router.refresh()
        }}
      />

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between px-6 py-4 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl">
          <div className="text-sm text-slate-600 dark:text-slate-400">
            Page {pagination.page} sur {pagination.totalPages} • {pagination.total} document
            {pagination.total > 1 ? "s" : ""}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handlePageChange(pagination.page - 1)}
              disabled={pagination.page <= 1}
              className="px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              PrÃ©cÃ©dent
            </button>
            <div className="flex items-center gap-1">
              {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                let pageNum: number
                if (pagination.totalPages <= 5) {
                  pageNum = i + 1
                } else if (pagination.page <= 3) {
                  pageNum = i + 1
                } else if (pagination.page >= pagination.totalPages - 2) {
                  pageNum = pagination.totalPages - 4 + i
                } else {
                  pageNum = pagination.page - 2 + i
                }

                return (
                  <button
                    key={pageNum}
                    onClick={() => handlePageChange(pageNum)}
                    className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                      pageNum === pagination.page
                        ? "bg-amen-primary dark:bg-amen-primary-light text-white"
                        : "text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600"
                    }`}
                  >
                    {pageNum}
                  </button>
                )
              })}
            </div>
            <button
              onClick={() => handlePageChange(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages}
              className="px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Suivant
            </button>
          </div>
        </div>
      )}

    </div>
    </DocumentSelectionProvider>
  )
}

