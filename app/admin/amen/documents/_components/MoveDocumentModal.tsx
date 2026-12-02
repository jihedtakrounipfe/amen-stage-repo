"use client"

import { useState, useEffect, useCallback } from "react"
import { X, Folder, Building2, Lock, ChevronRight, ChevronDown } from "lucide-react"
import { getFolders } from "@/app/actions/folder"
import { updateAmenDocumentMetadata } from "@/app/actions/amen-document"
import { updateFolder } from "@/app/actions/folder"
import { FolderVisibility, BusinessUnit } from "@prisma/client"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

interface FolderNode {
  id: string
  name: string
  visibility: FolderVisibility
  parentId: string | null
  _count: {
    documents: number
    children: number
  }
  children?: FolderNode[]
}

interface MoveDocumentModalProps {
  isOpen: boolean
  onClose: () => void
  documentId?: string
  documentIds?: string[] // Pour dÃ©placer plusieurs documents
  documentName?: string
  documentVisibility?: string
  folderId?: string
  folderName?: string
  folderVisibility?: FolderVisibility
  currentFolderId?: string | null
  defaultVisibility?: FolderVisibility
  onMoveComplete?: (newParentId: string | null) => void | Promise<void> // Callback aprÃ¨s dÃ©placement rÃ©ussi avec le nouveau parentId
}

export function MoveDocumentModal({
  isOpen,
  onClose,
  documentId,
  documentIds,
  documentName,
  documentVisibility,
  folderId,
  folderName,
  folderVisibility,
  currentFolderId,
  defaultVisibility = FolderVisibility.COMPANY,
  onMoveComplete,
}: MoveDocumentModalProps) {
  const router = useRouter()
  const [folders, setFolders] = useState<FolderNode[]>([])
  const [loading, setLoading] = useState(false)
  const [moving, setMoving] = useState(false)
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set())
  const [selectedFolderId, setSelectedFolderId] = useState<string | null | undefined>(undefined)

  const isMovingDocument = !!(documentId || (documentIds && documentIds.length > 0))
  const isMovingFolder = !!folderId
  const isMovingMultiple = !!(documentIds && documentIds.length > 1)

  const loadFolders = useCallback(async () => {
    setLoading(true)
    try {
      const result = await getFolders({
        visibility: defaultVisibility,
        businessUnit: BusinessUnit.AMEN,
      })
      if (result.success && result.folders) {
        // Construire l'arborescence
        const folderMap = new Map<string, FolderNode>()
        const rootFolders: FolderNode[] = []

        result.folders.forEach((folder: any) => {
          folderMap.set(folder.id, { ...folder, children: [] })
        })

        result.folders.forEach((folder: any) => {
          const node = folderMap.get(folder.id)!
          if (folder.parentId) {
            const parent = folderMap.get(folder.parentId)
            if (parent) {
              parent.children = parent.children || []
              parent.children.push(node)
            }
          } else {
            rootFolders.push(node)
          }
        })

        // Fonction rÃ©cursive pour exclure un dossier et tous ses descendants
        const excludeFolderAndDescendants = (folder: FolderNode, excludeId: string): boolean => {
          if (folder.id === excludeId) return false
          if (folder.children) {
            folder.children = folder.children.filter(child => excludeFolderAndDescendants(child, excludeId))
          }
          return true
        }

        // Exclure le dossier en cours de dÃ©placement et ses descendants s'il s'agit d'un dossier
        let filteredFolders = rootFolders
        if (isMovingFolder && folderId) {
          filteredFolders = rootFolders.filter(f => excludeFolderAndDescendants(f, folderId))
        }
        
        // Exclure aussi le dossier actuel et ses descendants
        if (currentFolderId) {
          filteredFolders = filteredFolders.filter(f => excludeFolderAndDescendants(f, currentFolderId))
        }

        setFolders(filteredFolders)
      }
    } catch (error: any) {
      toast.error("Erreur lors du chargement des dossiers")
      console.error(error)
    } finally {
      setLoading(false)
    }
  }, [defaultVisibility, isMovingFolder, folderId, currentFolderId])

  useEffect(() => {
    if (isOpen) {
      loadFolders()
      setSelectedFolderId(undefined) // undefined = rien sÃ©lectionnÃ©, null = racine sÃ©lectionnÃ©e
    }
  }, [isOpen, loadFolders])

  const toggleExpand = (folderId: string) => {
    setExpandedFolders((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(folderId)) {
        newSet.delete(folderId)
      } else {
        newSet.add(folderId)
      }
      return newSet
    })
  }

  const handleMove = async () => {
    // selectedFolderId peut Ãªtre null pour la racine, donc on vÃ©rifie seulement qu'il n'est pas undefined
    if (selectedFolderId === undefined) {
      toast.error("Veuillez sÃ©lectionner un dossier de destination")
      return
    }

    setMoving(true)
    try {
      if (isMovingDocument) {
        // DÃ©placer un ou plusieurs documents
        const idsToMove = documentIds && documentIds.length > 0 ? documentIds : (documentId ? [documentId] : [])
        
        if (idsToMove.length === 0) {
          toast.error("Aucun document Ã  dÃ©placer")
          return
        }

        let successCount = 0
        let errorCount = 0

        // DÃ©placer tous les documents
        const results = await Promise.all(
          idsToMove.map(async (id) => {
            try {
              const result = await updateAmenDocumentMetadata(id, {
                folderId: selectedFolderId, // null est valide pour la racine
              })
              if (result.error) {
                errorCount++
                return { success: false, error: result.error }
              }
              successCount++
              return { success: true }
            } catch (error: any) {
              errorCount++
              return { success: false, error: error.message }
            }
          })
        )

        if (errorCount > 0) {
          toast.error(`${errorCount} document(s) n'ont pas pu Ãªtre dÃ©placÃ©(s)`)
        }
        if (successCount > 0) {
          toast.success(`${successCount} document(s) dÃ©placÃ©(s) avec succÃ¨s`)
          // Appeler le callback pour rafraÃ®chir avec le nouveau folderId
          if (onMoveComplete) {
            await onMoveComplete(selectedFolderId)
          }
          router.refresh()
          onClose()
        }
      } else if (isMovingFolder && folderId) {
        const result = await updateFolder(folderId, {
          parentId: selectedFolderId, // null est valide pour la racine
        })
        if (result.error) {
          toast.error(result.error)
        } else {
          toast.success("Dossier dÃ©placÃ© avec succÃ¨s")
          // Appeler le callback pour rafraÃ®chir l'arborescence avec le nouveau parentId
          if (onMoveComplete) {
            await onMoveComplete(selectedFolderId)
          }
          router.refresh()
          onClose()
        }
      }
    } catch (error: any) {
      toast.error(error.message || "Erreur lors du dÃ©placement")
    } finally {
      setMoving(false)
    }
  }

  const renderFolder = (folder: FolderNode, level: number = 0): React.JSX.Element => {
    const isExpanded = expandedFolders.has(folder.id)
    const isSelected = selectedFolderId === folder.id
    const hasChildren = (folder.children && folder.children.length > 0) || (folder._count?.children || 0) > 0

    return (
      <div key={folder.id}>
        <div
          className={`flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer transition-colors ${
            isSelected
              ? "bg-amen-primary/10 dark:bg-amen-primary-light/20"
              : "hover:bg-slate-100 dark:hover:bg-slate-700"
          }`}
          style={{ paddingLeft: `${level * 1.5 + 0.5}rem` }}
          onClick={() => setSelectedFolderId(folder.id)}
        >
          <button
            onClick={(e) => {
              e.stopPropagation()
              if (hasChildren) {
                toggleExpand(folder.id)
              }
            }}
            className="p-0.5 hover:bg-slate-200 dark:hover:bg-slate-600 rounded transition-colors flex-shrink-0"
          >
            {hasChildren ? (
              isExpanded ? (
                <ChevronDown className="h-4 w-4 text-slate-500" />
              ) : (
                <ChevronRight className="h-4 w-4 text-slate-500" />
              )
            ) : (
              <div className="w-4 h-4" />
            )}
          </button>
          {folder.visibility === FolderVisibility.COMPANY ? (
            <Building2 className="h-4 w-4 flex-shrink-0 text-blue-500" />
          ) : (
            <Lock className="h-4 w-4 flex-shrink-0 text-amber-500" />
          )}
          <span className="text-sm text-slate-700 dark:text-slate-300 flex-1">
            {folder.name}
          </span>
          {isSelected && (
            <div className="w-2 h-2 rounded-full bg-amen-primary dark:bg-amen-primary-light flex-shrink-0" />
          )}
        </div>
        {isExpanded && folder.children && folder.children.length > 0 && (
          <div>
            {folder.children.map((child) => renderFolder(child, level + 1))}
          </div>
        )}
      </div>
    )
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70">
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              DÃ©placer {isMovingDocument 
                ? (isMovingMultiple ? "les documents" : "le document")
                : "le dossier"}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {isMovingDocument 
                ? (isMovingMultiple 
                  ? `${documentIds?.length || 0} document(s) sÃ©lectionnÃ©(s)`
                  : documentName)
                : folderName}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amen-primary dark:border-amen-primary-light" />
            </div>
          ) : (
            <div className="space-y-1">
              {/* Option "Racine" */}
              <div
                className={`flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer transition-colors ${
                  selectedFolderId === null
                    ? "bg-amen-primary/10 dark:bg-amen-primary-light/20"
                    : "hover:bg-slate-100 dark:hover:bg-slate-700"
                }`}
                onClick={() => setSelectedFolderId(null)}
              >
                <Folder className="h-4 w-4 flex-shrink-0 text-slate-500" />
                <span className="text-sm text-slate-700 dark:text-slate-300 flex-1">
                  Racine ({defaultVisibility === FolderVisibility.COMPANY ? "Entreprise" : "Privé"})
                </span>
                {selectedFolderId === null && (
                  <div className="w-2 h-2 rounded-full bg-amen-primary dark:bg-amen-primary-light flex-shrink-0" />
                )}
              </div>

              {/* Arborescence des dossiers */}
              {folders.map((folder) => renderFolder(folder))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 border-t border-slate-200 dark:border-slate-700">
          <button
            onClick={onClose}
            disabled={moving}
            className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50"
          >
            Annuler
          </button>
          <button
            onClick={handleMove}
            disabled={moving}
            className="px-4 py-2 text-sm font-medium text-white bg-amen-primary dark:bg-amen-primary-light rounded-lg hover:bg-[#2E3E5F] dark:hover:bg-amen-primary-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {moving ? "DÃ©placement..." : "DÃ©placer"}
          </button>
        </div>
      </div>
    </div>
  )
}
