"use client"

import { useState, useEffect, useCallback } from "react"
import { Folder, ChevronRight, ChevronDown, Plus, Building2, Lock } from "lucide-react"
import { FolderVisibility, BusinessUnit } from "@prisma/client"
import { getFolders, createFolder, updateFolder } from "@/app/actions/folder"
import { FolderContextMenu } from "./FolderContextMenu"
import { InlineRename } from "./InlineRename"
import { MoveDocumentModal } from "./MoveDocumentModal"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { toast } from "sonner"

interface FolderNode {
  id: string
  name: string
  visibility: FolderVisibility
  parentId: string | null
  userId: string
  businessUnit: string
  createdAt: Date | string
  _count: {
    documents: number
    children: number
  }
  children?: FolderNode[]
}

interface FolderTreeProps {
  currentFolderId?: string | null
  onFolderSelect?: (folderId: string | null) => void
  visibilityFilter: FolderVisibility // Filtrer par visibilité (COMPANY ou PRIVATE)
}

export function FolderTree({ currentFolderId, onFolderSelect, visibilityFilter }: FolderTreeProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [folders, setFolders] = useState<FolderNode[]>([])
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null)
  const [moveFolder, setMoveFolder] = useState<FolderNode | null>(null)

  const loadFolders = useCallback(async () => {
    try {
      setLoading(true)
      // Récupérer TOUS les dossiers (pas seulement les racines) pour construire l'arborescence complète
      // Pour les dossiers privés, inclure le dossier utilisateur pour pouvoir le masquer
      const result = await getFolders({ 
        visibility: visibilityFilter,
        includeUserFolder: visibilityFilter === FolderVisibility.PRIVATE,
        businessUnit: BusinessUnit.AMEN
      })
      if (result.success && result.folders) {
        // Pour les dossiers privés, identifier et masquer le dossier utilisateur
        let foldersToProcess = result.folders
        let userFolderId: string | null = null

        if (visibilityFilter === FolderVisibility.PRIVATE) {
          // Trouver le dossier "Privé" (parentId null)
          const privateRootFolder = result.folders.find((f: any) => f.name === "Privé" && !f.parentId)
          if (privateRootFolder) {
            // Trouver le dossier utilisateur (enfant de "Privé")
            userFolderId = result.folders.find((f: any) => f.parentId === privateRootFolder.id)?.id || null
          }
        }

        // Organiser les dossiers en arborescence
        const folderMap = new Map<string, FolderNode>()
        const rootFolders: FolderNode[] = []

        // Filtrer le dossier utilisateur s'il existe
        foldersToProcess.forEach((folder: any) => {
          if (folder.id !== userFolderId) {
            folderMap.set(folder.id, { ...folder, children: [] })
          }
        })

        foldersToProcess.forEach((folder: any) => {
          // Ignorer le dossier utilisateur
          if (folder.id === userFolderId) {
            return
          }

          const node = folderMap.get(folder.id)
          if (!node) return

          // Si le parent est le dossier utilisateur, traiter ce dossier comme une racine
          if (folder.parentId === userFolderId) {
            rootFolders.push(node)
          } else if (folder.parentId) {
            const parent = folderMap.get(folder.parentId)
            if (parent) {
              parent.children = parent.children || []
              parent.children.push(node)
            } else {
              // Si le parent n'est pas dans la liste (filtré), ajouter quand même le dossier à la racine
              rootFolders.push(node)
            }
          } else {
            // Ignorer le dossier "Privé" lui-même dans l'affichage
            if (folder.name !== "Privé") {
              rootFolders.push(node)
            }
          }
        })

        // Trier les dossiers
        const sortFolders = (folders: FolderNode[]): FolderNode[] => {
          return folders.sort((a, b) => a.name.localeCompare(b.name)).map(folder => ({
            ...folder,
            children: folder.children ? sortFolders(folder.children) : [],
          }))
        }

        const sortedRootFolders = sortFolders(rootFolders)
        setFolders(sortedRootFolders)
      }
    } catch (error) {
      console.error("Error loading folders:", error)
    } finally {
      setLoading(false)
    }
  }, [visibilityFilter])

  useEffect(() => {
    loadFolders()
  }, [loadFolders])

  // Développer automatiquement le dossier actuel et ses parents
  useEffect(() => {
    if (currentFolderId && folders.length > 0) {
      const expandParents = (folderId: string | null, folderList: FolderNode[]): string[] => {
        const expanded: string[] = []
        for (const folder of folderList) {
          if (folder.id === folderId) {
            expanded.push(folder.id)
            return expanded
          }
          if (folder.children && folder.children.length > 0) {
            const childExpanded = expandParents(folderId, folder.children)
            if (childExpanded.length > 0) {
              expanded.push(folder.id, ...childExpanded)
              return expanded
            }
          }
        }
        return expanded
      }
      const toExpand = expandParents(currentFolderId, folders)
      if (toExpand.length > 0) {
        setExpandedFolders((prev) => {
          const next = new Set(prev)
          toExpand.forEach(id => next.add(id))
          return next
        })
      }
    }
  }, [currentFolderId, folders])

  // Développer automatiquement tous les dossiers qui ont des enfants pour voir tous les sous-dossiers
  useEffect(() => {
    if (folders.length > 0) {
      const expandAllWithChildren = (folderList: FolderNode[]): string[] => {
        const expanded: string[] = []
        for (const folder of folderList) {
          if (folder.children && folder.children.length > 0) {
            expanded.push(folder.id)
            // Récursivement développer les enfants
            expanded.push(...expandAllWithChildren(folder.children))
          }
        }
        return expanded
      }
      const toExpand = expandAllWithChildren(folders)
      if (toExpand.length > 0) {
        setExpandedFolders((prev) => {
          const next = new Set(prev)
          toExpand.forEach(id => next.add(id))
          return next
        })
      }
    }
  }, [folders])

  const toggleExpand = (folderId: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev)
      if (next.has(folderId)) {
        next.delete(folderId)
      } else {
        next.add(folderId)
      }
      return next
    })
  }

  const getFolderUrl = (folderId: string | null) => {
    const params = new URLSearchParams(searchParams.toString())
    if (folderId) {
      params.set("folderId", folderId)
    } else {
      params.delete("folderId")
    }
    params.delete("page")
    return `/admin/amen/documents?${params.toString()}`
  }

  const handleFolderClick = (folderId: string | null, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    if (onFolderSelect) {
      onFolderSelect(folderId)
    } else {
      router.push(getFolderUrl(folderId))
    }
  }


  const renderFolder = (folder: FolderNode, level: number = 0): React.JSX.Element => {
    const isExpanded = expandedFolders.has(folder.id)
    const isSelected = currentFolderId === folder.id
    const isRenaming = renamingFolderId === folder.id
    // Utiliser _count.children pour détecter s'il y a des enfants (même s'ils sont filtrés)
    const hasChildren = (folder._count?.children || 0) > 0 || (folder.children && folder.children.length > 0)
    const hasVisibleChildren = folder.children && folder.children.length > 0

    return (
      <div key={folder.id}>
        <div
          className={`flex items-center gap-2 px-2 py-1.5 rounded-lg group hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors ${
            isSelected ? "bg-amen-primary/10 dark:bg-amen-primary-light/20" : ""
          } ${isRenaming ? "bg-slate-100 dark:bg-slate-700" : ""}`}
          style={{ paddingLeft: `${level * 1.5 + 0.5}rem` }}
        >
          <button
            data-folder-action="expand"
            onClick={(e) => {
              e.stopPropagation()
              if (hasChildren) {
                toggleExpand(folder.id)
              }
            }}
            className="p-0.5 hover:bg-slate-200 dark:hover:bg-slate-600 rounded transition-colors flex-shrink-0"
            aria-label={hasChildren ? (isExpanded ? "Réduire" : "Développer") : undefined}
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
            <Building2 className={`h-4 w-4 flex-shrink-0 ${isSelected ? "text-blue-600 dark:text-blue-400" : "text-blue-500"}`} />
          ) : (
            <Lock className={`h-4 w-4 flex-shrink-0 ${isSelected ? "text-amber-600 dark:text-amber-400" : "text-amber-500"}`} />
          )}
          {isRenaming ? (
            <>
              <div className="flex-1 min-w-0">
                <InlineRename
                  currentName={folder.name}
                  onSave={async (newName: string) => {
                    const result = await updateFolder(folder.id, { name: newName })
                    if (result.error) {
                      toast.error(result.error)
                      throw new Error(result.error)
                    }
                    toast.success("Dossier renommé avec succès")
                    setRenamingFolderId(null)
                    await loadFolders()
                    router.refresh()
                  }}
                  onCancel={() => {
                    setRenamingFolderId(null)
                  }}
                  placeholder="Nom du dossier"
                  className="w-full"
                />
              </div>
              <span className="text-xs text-slate-400 dark:text-slate-500 flex-shrink-0">
                {folder._count.documents + folder._count.children}
              </span>
            </>
          ) : (
            <>
              {onFolderSelect ? (
                <button
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    handleFolderClick(folder.id, e)
                  }}
                  className={`flex-1 flex items-center gap-2 text-left cursor-pointer hover:opacity-80 transition-opacity ${
                    isSelected
                      ? "font-semibold text-amen-primary dark:text-amen-primary-light"
                      : "text-slate-700 dark:text-slate-300"
                  }`}
                  type="button"
                >
                  <span className="text-sm truncate">
                    {folder.name}
                  </span>
                </button>
              ) : (
                <Link
                  href={getFolderUrl(folder.id)}
                  onClick={(e) => {
                    if (!onFolderSelect) {
                      e.stopPropagation()
                    }
                  }}
                  className={`flex-1 flex items-center gap-2 text-left cursor-pointer hover:opacity-80 transition-opacity ${
                    isSelected
                      ? "font-semibold text-amen-primary dark:text-amen-primary-light"
                      : "text-slate-700 dark:text-slate-300"
                  }`}
                >
                  <span className="text-sm truncate">
                    {folder.name}
                  </span>
                </Link>
              )}
              <span className="text-xs text-slate-400 dark:text-slate-500 flex-shrink-0">
                {folder._count.documents + folder._count.children}
              </span>
              {!isRenaming && (
                <div 
                  className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none group-hover:pointer-events-auto flex-shrink-0" 
                  onClick={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <FolderContextMenu
                    folder={folder}
                    onRename={async () => {
                      setRenamingFolderId(folder.id)
                      await loadFolders()
                    }}
                    onMove={() => {
                      setMoveFolder(folder)
                    }}
                    onRenameComplete={() => {
                      setRenamingFolderId(null)
                    }}
                    onDelete={async () => {
                      await loadFolders()
                      if (currentFolderId === folder.id) {
                        const params = new URLSearchParams(searchParams.toString())
                        params.delete("folderId")
                        params.delete("page")
                        router.push(`/admin/amen/documents?${params.toString()}`)
                      }
                    }}
                    onCreateSubfolder={async () => {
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
                        
                        const result = await createFolder({
                          name: defaultName,
                          parentId: folder.id,
                          visibility: folder.visibility,
                        })

                        if (result.success && result.folder) {
                          toast.success("Dossier créé avec succès")
                          setExpandedFolders((prev) => new Set(prev).add(folder.id))
                          await loadFolders()
                          setRenamingFolderId(result.folder.id)
                          setTimeout(() => {
                            setExpandedFolders((prev) => new Set(prev).add(folder.id))
                          }, 100)
                        } else {
                          toast.error(result.error || "Erreur lors de la création du dossier")
                        }
                      } catch (error: any) {
                        toast.error(error.message || "Erreur inattendue")
                      } finally {
                        setCreatingFolder(false)
                      }
                    }}
                  />
                </div>
              )}
            </>
          )}
        </div>
        {isExpanded && hasChildren && (
          <div>
            {hasVisibleChildren ? (
              folder.children!.map((child) => renderFolder(child, level + 1))
            ) : (
              <div className="px-2 py-2 text-xs text-slate-400 dark:text-slate-500 italic" style={{ paddingLeft: `${(level + 1) * 1.5 + 0.5}rem` }}>
                Aucun sous-dossier visible
              </div>
            )}
          </div>
        )}
      </div>
    )
  }

  if (loading) {
    return (
      <div className="p-4 text-sm text-slate-500 dark:text-slate-400">Chargement des dossiers...</div>
    )
  }

  // Filtrer les dossiers selon la visibilité
  const filteredFolders = folders.filter((f) => f.visibility === visibilityFilter)

  // Déterminer la visibilité par défaut pour le nouveau dossier
  const defaultVisibility = visibilityFilter

  return (
    <>
      <div className="space-y-1">
        {onFolderSelect ? (
          <button
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              handleFolderClick(null, e)
            }}
            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer group hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors text-left ${
              currentFolderId === null ? "bg-amen-primary/10 dark:bg-amen-primary-light/20" : ""
            }`}
            type="button"
          >
            <Folder className="h-4 w-4 text-slate-500 flex-shrink-0" />
            <span
              className={`flex-1 text-sm ${
                currentFolderId === null
                  ? "font-semibold text-amen-primary dark:text-amen-primary-light"
                  : "text-slate-700 dark:text-slate-300"
              }`}
            >
              {visibilityFilter === FolderVisibility.COMPANY 
                ? "Dossiers Entreprise" 
                : "Dossiers Privés"}
            </span>
          </button>
        ) : (
          <Link
            href={getFolderUrl(null)}
            onClick={(e) => e.stopPropagation()}
            className={`flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer group hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors ${
              currentFolderId === null ? "bg-amen-primary/10 dark:bg-amen-primary-light/20" : ""
            }`}
          >
            <Folder className="h-4 w-4 text-slate-500 flex-shrink-0" />
            <span
              className={`flex-1 text-sm ${
                currentFolderId === null
                  ? "font-semibold text-amen-primary dark:text-amen-primary-light"
                  : "text-slate-700 dark:text-slate-300"
              }`}
            >
              {visibilityFilter === FolderVisibility.COMPANY 
                ? "Dossiers Entreprise" 
                : "Dossiers Privés"}
            </span>
          </Link>
        )}

        {/* Afficher les dossiers filtrés selon la visibilité */}
        {filteredFolders.length > 0 ? (
          filteredFolders.map((folder) => renderFolder(folder, 0))
        ) : (
          <div className="px-2 py-4 text-sm text-slate-500 dark:text-slate-400 text-center">
            Aucun dossier {visibilityFilter === FolderVisibility.COMPANY ? "entreprise" : "privé"}
          </div>
        )}
      </div>

      <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
        <button
          onClick={async () => {
            if (creatingFolder) return
            setCreatingFolder(true)
            try {
              // Générer un nom par défaut unique
              const timestamp = new Date().toLocaleString('fr-FR', { 
                day: '2-digit', 
                month: '2-digit', 
                hour: '2-digit', 
                minute: '2-digit' 
              })
              const defaultName = `Nouveau dossier ${timestamp}`
              
              const result = await createFolder({
                name: defaultName,
                parentId: null,
                visibility: defaultVisibility,
                businessUnit: BusinessUnit.AMEN,
              })

              if (result.success && result.folder) {
                toast.success("Dossier créé avec succès")
                await loadFolders()
                // Activer le mode renommage pour le nouveau dossier
                setRenamingFolderId(result.folder.id)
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
          className="w-full flex items-center gap-2 px-2 py-1.5 text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Plus className="h-4 w-4" />
          {creatingFolder ? "Création..." : `Nouveau dossier ${visibilityFilter === FolderVisibility.COMPANY ? "entreprise" : "privé"}`}
        </button>
      </div>

      {moveFolder && (
        <MoveDocumentModal
          isOpen={!!moveFolder}
          onClose={() => setMoveFolder(null)}
          folderId={moveFolder.id}
          folderName={moveFolder.name}
          folderVisibility={moveFolder.visibility}
          currentFolderId={currentFolderId}
          defaultVisibility={visibilityFilter}
          onMoveComplete={async (newParentId) => {
            // Rafraîchir l'arborescence après le déplacement
            await loadFolders()
            // Attendre un peu pour que la base de données soit à jour
            await new Promise(resolve => setTimeout(resolve, 300))
            // Recharger à nouveau pour être sûr
            await loadFolders()
            // Expanser le dossier parent de destination pour voir le dossier déplacé
            if (newParentId) {
              setExpandedFolders((prev) => new Set(prev).add(newParentId))
            }
          }}
        />
      )}
    </>
  )
}

