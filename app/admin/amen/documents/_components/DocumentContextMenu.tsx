"use client"

import { useState, useEffect } from "react"
import * as DropdownMenu from "@radix-ui/react-dropdown-menu"
import { MoreVertical, Edit, Trash2, Share2, Download, Move, Eye } from "lucide-react"
import { InlineRename } from "./InlineRename"
import { DocumentShareModal } from "./DocumentShareModal"
import { deleteAmenDocument, updateAmenDocumentMetadata } from "@/app/actions/amen-document"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { DocumentVisibility } from "@prisma/client"
import { getDocumentDownloadUrl, getDocumentPreviewUrl } from "@/lib/document-url"

interface DocumentContextMenuProps {
  document: {
    id: string
    name: string
    url: string
    visibility?: DocumentVisibility
  }
  onMove?: () => void
  onRenameStateChange?: (isRenaming: boolean) => void // Callback pour notifier le parent du changement d'Ã©tat
}

export function DocumentContextMenu({ document, onMove, onRenameStateChange }: DocumentContextMenuProps) {
  const router = useRouter()
  const [isRenaming, setIsRenaming] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [sharingDocument, setSharingDocument] = useState<typeof document | null>(null)

  // Notifier le parent quand l'Ã©tat de renommage change
  useEffect(() => {
    if (onRenameStateChange) {
      onRenameStateChange(isRenaming)
    }
  }, [isRenaming, onRenameStateChange])

  const handleRename = async (newName: string) => {
    try {
      const result = await updateAmenDocumentMetadata(document.id, { name: newName })
      if (result.error) {
        toast.error(result.error)
        throw new Error(result.error)
      }
      toast.success("Document renommÃ© avec succÃ¨s")
      setIsRenaming(false)
      router.refresh()
    } catch (error: any) {
      toast.error(error.message || "Erreur lors du renommage")
      throw error
    }
  }

  const handleDelete = async () => {
    if (!confirm(`ÃŠtes-vous sÃ»r de vouloir supprimer "${document.name}" ?`)) {
      return
    }

    setIsDeleting(true)
    try {
      const result = await deleteAmenDocument(document.id)
      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success("Document supprimÃ© avec succÃ¨s")
        router.refresh()
      }
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de la suppression")
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-amen-primary dark:hover:text-amen-primary-light transition-colors"
            title="Actions"
          >
            <MoreVertical className="h-4 w-4" />
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            className="z-50 min-w-[8rem] overflow-hidden rounded-md border border-slate-200 bg-white p-1 shadow-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 dark:border-slate-700 dark:bg-slate-800"
            align="end"
          >
            <DropdownMenu.Item
              onClick={() => window.open(getDocumentPreviewUrl(document.id), "_blank")}
              className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-slate-100 focus:text-slate-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-slate-700 dark:focus:text-slate-50"
            >
              <Eye className="mr-2 h-4 w-4" />
              <span>Voir</span>
            </DropdownMenu.Item>
            <DropdownMenu.Item
              onClick={() => {
                const linkElement = window.document.createElement("a")
                linkElement.href = getDocumentDownloadUrl(document.id, true)
                linkElement.download = document.name
                linkElement.click()
              }}
              className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-slate-100 focus:text-slate-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-slate-700 dark:focus:text-slate-50"
            >
              <Download className="mr-2 h-4 w-4" />
              <span>TÃ©lÃ©charger</span>
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="my-1 h-px bg-slate-200 dark:bg-slate-700" />
            <DropdownMenu.Item
              onClick={() => setIsRenaming(true)}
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
            <DropdownMenu.Item
              onClick={() => setSharingDocument(document)}
              className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-slate-100 focus:text-slate-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-slate-700 dark:focus:text-slate-50"
            >
              <Share2 className="mr-2 h-4 w-4" />
              <span>Partager</span>
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="my-1 h-px bg-slate-200 dark:bg-slate-700" />
            <DropdownMenu.Item
              onClick={handleDelete}
              disabled={isDeleting}
              className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-red-100 focus:text-red-900 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-red-900/20 dark:focus:text-red-400"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              <span>Supprimer</span>
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      {sharingDocument && (
        <DocumentShareModal
          documentId={sharingDocument.id}
          documentName={sharingDocument.name}
          onClose={() => setSharingDocument(null)}
        />
      )}
    </>
  )
}

