"use client"

import { useState } from "react"
import * as DropdownMenu from "@radix-ui/react-dropdown-menu"
import { MoreVertical, Edit, Trash2, FolderPlus, Move } from "lucide-react"
import { deleteFolder } from "@/app/actions/folder"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { FolderVisibility } from "@prisma/client"

interface FolderContextMenuProps {
  folder: {
    id: string
    name: string
    visibility: FolderVisibility
    _count?: {
      documents: number
      children: number
    }
  }
  onCreateSubfolder?: () => void
  onDelete?: () => void | Promise<void> // Callback aprÃ¨s suppression rÃ©ussie
  onRename?: () => void | Promise<void> // Callback aprÃ¨s renommage rÃ©ussi
  onMove?: () => void // Callback pour dÃ©placer le dossier
  autoRename?: boolean // Active automatiquement le mode renommage au montage
  onRenameComplete?: () => void // Callback aprÃ¨s renommage rÃ©ussi (pour rÃ©initialiser l'Ã©tat)
}

export function FolderContextMenu({ folder, onCreateSubfolder, onDelete, onRename, onMove, autoRename = false, onRenameComplete }: FolderContextMenuProps) {
  const router = useRouter()
  const [isDeleting, setIsDeleting] = useState(false)
  
  // Note: Le renommage est maintenant gÃ©rÃ© par le parent (FolderTree)
  // On ne gÃ¨re plus l'Ã©tat isRenaming ici, on notifie juste le parent via onRename

  const handleDelete = async () => {
    if (!confirm(`ÃŠtes-vous sÃ»r de vouloir supprimer le dossier "${folder.name}" ?`)) {
      return
    }

    setIsDeleting(true)
    try {
      const result = await deleteFolder(folder.id)
      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success("Dossier supprimÃ© avec succÃ¨s")
        // Appeler le callback pour recharger l'arborescence immÃ©diatement
        if (onDelete) {
          await onDelete()
        }
        // RafraÃ®chir aussi la page pour mettre Ã  jour les autres composants
        router.refresh()
      }
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de la suppression")
    } finally {
      setIsDeleting(false)
    }
  }

  // Ne pas retourner InlineRename ici - le parent (FolderTree) gÃ¨re l'affichage
  // On notifie juste le parent via onRename quand on veut renommer

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-amen-primary dark:hover:text-amen-primary-light transition-colors"
          title="Actions"
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <MoreVertical className="h-4 w-4" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="z-50 min-w-[8rem] overflow-hidden rounded-md border border-slate-200 bg-white p-1 shadow-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 dark:border-slate-700 dark:bg-slate-800"
          align="end"
        >
          {onCreateSubfolder && (
            <>
              <DropdownMenu.Item
                onClick={onCreateSubfolder}
                className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-slate-100 focus:text-slate-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-slate-700 dark:focus:text-slate-50"
              >
                <FolderPlus className="mr-2 h-4 w-4" />
                <span>Nouveau sous-dossier</span>
              </DropdownMenu.Item>
              <DropdownMenu.Separator className="my-1 h-px bg-slate-200 dark:bg-slate-700" />
            </>
          )}
          <DropdownMenu.Item
            onClick={() => {
              if (onRename) {
                // Le parent (FolderTree) gÃ¨re l'Ã©tat de renommage
                onRename()
              }
            }}
            className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-slate-100 focus:text-slate-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-slate-700 dark:focus:text-slate-50"
          >
            <Edit className="mr-2 h-4 w-4" />
            <span>Renommer</span>
          </DropdownMenu.Item>
          {onMove && (
            <DropdownMenu.Item
              onClick={onMove}
              className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-slate-100 focus:text-slate-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-slate-700 dark:focus:text-slate-50"
            >
              <Move className="mr-2 h-4 w-4" />
              <span>DÃ©placer</span>
            </DropdownMenu.Item>
          )}
          <DropdownMenu.Separator className="my-1 h-px bg-slate-200 dark:bg-slate-700" />
          <DropdownMenu.Item
            onClick={handleDelete}
            disabled={isDeleting || (folder._count && (folder._count.documents > 0 || folder._count.children > 0))}
            className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-red-100 focus:text-red-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-red-900/20 dark:focus:text-red-400"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            <span>Supprimer</span>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}


