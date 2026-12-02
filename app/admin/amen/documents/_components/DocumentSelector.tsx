"use client"

import React, { createContext, useContext, useState, useCallback, useMemo } from "react"
import { Trash2, Share2, Folder, X } from "lucide-react"
import { toast } from "sonner"
import { deleteAmenDocument } from "@/app/actions/amen-document"
import { useRouter, useSearchParams } from "next/navigation"
import { DocumentShareModal } from "./DocumentShareModal"
import { MoveDocumentModal } from "./MoveDocumentModal"
import { DocumentVisibility, FolderVisibility } from "@prisma/client"

interface DocumentSelectionContextType {
  selectedIds: Set<string>
  toggle: (id: string, force?: boolean) => void
  isSelected: (id: string) => boolean
  clearSelection: () => void
  add: (id: string) => void
  count: number
}

const DocumentSelectionContext = createContext<DocumentSelectionContextType | undefined>(undefined)

export function DocumentSelectionProvider({ children }: { children: React.ReactNode }) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  const toggle = useCallback((id: string, force?: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (force === true) {
        next.add(id)
      } else if (force === false) {
        next.delete(id)
      } else {
        if (next.has(id)) {
          next.delete(id)
        } else {
          next.add(id)
        }
      }
      return next
    })
  }, [])

  const isSelected = useCallback((id: string) => selectedIds.has(id), [selectedIds])

  const clearSelection = useCallback(() => setSelectedIds(new Set()), [])

  const add = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }, [])

  const count = selectedIds.size

  const value = useMemo(
    () => ({ selectedIds, toggle, isSelected, clearSelection, add, count }),
    [selectedIds, toggle, isSelected, clearSelection, add, count]
  )

  return <DocumentSelectionContext.Provider value={value}>{children}</DocumentSelectionContext.Provider>
}

export function useDocumentSelection() {
  const context = useContext(DocumentSelectionContext)
  if (context === undefined) {
    throw new Error("useDocumentSelection must be used within a DocumentSelectionProvider")
  }
  return context
}

export function DocumentMultiActions() {
  const { selectedIds, clearSelection, count } = useDocumentSelection()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set())
  const [sharingDocuments, setSharingDocuments] = useState<string[]>([])
  const [showMoveModal, setShowMoveModal] = useState(false)
  
  const currentFolderId = searchParams.get("folderId") || null
  const visibility = searchParams.get("visibility") || "COMPANY"
  const defaultVisibility = visibility === "PRIVATE" ? FolderVisibility.PRIVATE : FolderVisibility.COMPANY

  const handleDeleteSelected = async () => {
    if (count === 0) return

    if (!confirm(`Êtes-vous sûr de vouloir supprimer ${count} document(s) ?`)) {
      return
    }

    const idsToDelete = Array.from(selectedIds)
    setDeletingIds(new Set(idsToDelete))

    try {
      const results = await Promise.all(idsToDelete.map((id) => deleteAmenDocument(id)))

      const errors = results.filter((r) => r.error)
      if (errors.length > 0) {
        toast.error(`${errors.length} document(s) n'ont pas pu être supprimé(s)`)
      } else {
        toast.success(`${idsToDelete.length} document(s) supprimé(s) avec succès`)
      }
      clearSelection()
      router.refresh()
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de la suppression des documents")
    } finally {
      setDeletingIds(new Set())
    }
  }

  const handleShareSelected = () => {
    if (count === 0) return
    setSharingDocuments(Array.from(selectedIds))
  }

  if (count === 0) {
    return null
  }

  return (
    <>
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-amen-primary dark:bg-amen-primary-light text-white p-3 rounded-xl shadow-lg flex items-center gap-4">
        <span className="text-sm font-medium">{count} document(s) sélectionné(s)</span>
        <div className="flex items-center gap-2">
          <button
            onClick={handleShareSelected}
            className="p-2 rounded-lg hover:bg-white/20 transition-colors"
            title="Partager la sélection"
          >
            <Share2 className="h-4 w-4" />
          </button>
          <button
            onClick={() => setShowMoveModal(true)}
            className="p-2 rounded-lg hover:bg-white/20 transition-colors"
            title="Déplacer la sélection"
          >
            <Folder className="h-4 w-4" />
          </button>
          <button
            onClick={handleDeleteSelected}
            disabled={deletingIds.size > 0}
            className="p-2 rounded-lg hover:bg-red-500/50 transition-colors disabled:opacity-50"
            title="Supprimer la sélection"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <button
            onClick={clearSelection}
            className="p-2 rounded-lg hover:bg-white/20 transition-colors"
            title="Annuler la sélection"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {sharingDocuments.length > 0 && (
        <DocumentShareModal
          documentId={sharingDocuments[0]}
          documentName={`Plusieurs documents (${sharingDocuments.length})`}
          onClose={() => setSharingDocuments([])}
        />
      )}

      {showMoveModal && (
        <MoveDocumentModal
          isOpen={showMoveModal}
          onClose={() => {
            setShowMoveModal(false)
          }}
          documentIds={Array.from(selectedIds)}
          currentFolderId={currentFolderId}
          defaultVisibility={defaultVisibility}
          onMoveComplete={async (newFolderId) => {
            clearSelection()
            router.refresh()
          }}
        />
      )}
    </>
  )
}

