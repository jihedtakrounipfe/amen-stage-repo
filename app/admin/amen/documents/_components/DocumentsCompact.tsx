"use client"

import { useState } from "react"
import Link from "next/link"
import { FileText, Eye, Lock, Building2, Folder, FolderOpen } from "lucide-react"
import { DocumentType, DocumentVisibility } from "@prisma/client"
import { DocumentPreview } from "./DocumentPreview"
import { DocumentContextMenu } from "./DocumentContextMenu"
import { InlineRename } from "./InlineRename"
import { MoveDocumentModal } from "./MoveDocumentModal"
import { updateAmenDocumentMetadata } from "@/app/actions/amen-document"
import { toast } from "sonner"
import { useRouter, useSearchParams } from "next/navigation"
import { DragDropZone } from "./DragDropZone"

interface Document {
  id: string
  name: string
  type: DocumentType
  size: number | null
  mimeType: string | null
  url: string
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

interface Subfolder {
  id: string
  name: string
  visibility: string
  _count: {
    documents: number
    children: number
  }
}

interface DocumentsCompactProps {
  documents: Document[]
  folderId?: string | null
  subfolders?: Subfolder[]
  defaultVisibility?: DocumentVisibility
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
  CERTIFICAT_DOUANE: "Certificat douanier",
  AWB: "AWB",
  CMR: "CMR",
}

const formatFileSize = (bytes: number | null) => {
  if (!bytes) return "-"
  if (bytes < 1024) return bytes + " B"
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + " KB"
  return (bytes / (1024 * 1024)).toFixed(2) + " MB"
}

export function DocumentsCompact({ documents, folderId, subfolders = [], defaultVisibility }: DocumentsCompactProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [previewDocument, setPreviewDocument] = useState<Document | null>(null)
  const [renamingDocumentId, setRenamingDocumentId] = useState<string | null>(null)
  const [moveDocument, setMoveDocument] = useState<Document | null>(null)

  const handleFolderClick = (subfolderId: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("folderId", subfolderId)
    params.delete("page")
    router.push(`/admin/amen/documents?${params.toString()}`)
  }

  return (
    <>
      <div className="space-y-1 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-lg overflow-hidden">
        {/* Afficher les sous-dossiers en premier */}
        {subfolders.map((subfolder) => (
          <div
            key={subfolder.id}
            onClick={() => handleFolderClick(subfolder.id)}
            className="group flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors border-b border-slate-100 dark:border-slate-700 last:border-b-0 cursor-pointer"
          >
            <div className="flex-shrink-0">
              {subfolder.visibility === "COMPANY" ? (
                <Building2 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              ) : (
                <Lock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-slate-500" />
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                  {subfolder.name}
                </p>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300">
                  Dossier
                </span>
              </div>
              <div className="flex items-center gap-3 mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                <span>{subfolder._count.documents + subfolder._count.children} Ã©lÃ©ment{subfolder._count.documents + subfolder._count.children > 1 ? 's' : ''}</span>
              </div>
            </div>
          </div>
        ))}
        {documents.map((doc) => (
          <div
            key={doc.id}
            className="group flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors border-b border-slate-100 dark:border-slate-700 last:border-b-0"
          >
            <div className="flex-shrink-0">
              <FileText className="h-5 w-5 text-slate-400 dark:text-slate-500" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                {renamingDocumentId === doc.id ? (
                  <InlineRename
                    currentName={doc.name}
                    onSave={async (newName: string) => {
                      const result = await updateAmenDocumentMetadata(doc.id, { name: newName })
                      if (result.error) {
                        toast.error(result.error)
                        throw new Error(result.error)
                      }
                      toast.success("Document renommÃ© avec succÃ¨s")
                      setRenamingDocumentId(null)
                      router.refresh()
                    }}
                    onCancel={() => {
                      setRenamingDocumentId(null)
                    }}
                    placeholder="Nom du document"
                    className="flex-1 min-w-0"
                  />
                ) : (
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {doc.name}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3 mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                <span>{DOCUMENT_TYPE_LABELS[doc.type]}</span>
                <span>â€¢</span>
                <span>{formatFileSize(doc.size)}</span>
                <span>â€¢</span>
                <span>{new Date(doc.createdAt).toLocaleDateString("fr-FR")}</span>
                {doc.user && (
                  <>
                    <span>â€¢</span>
                    <span className="truncate">{doc.user.name || doc.user.email}</span>
                  </>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={() => setPreviewDocument(doc)}
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-600 hover:text-amen-primary dark:hover:text-amen-primary-light transition-colors"
                title="PrÃ©visualiser"
              >
                <Eye className="h-4 w-4" />
              </button>
              <DocumentContextMenu 
                document={doc}
                onRenameStateChange={(isRenaming) => {
                  if (isRenaming) {
                    setRenamingDocumentId(doc.id)
                  } else {
                    setRenamingDocumentId(null)
                  }
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {documents.length === 0 && subfolders.length === 0 && (
        <DragDropZone
          folderId={folderId}
          defaultVisibility={defaultVisibility || DocumentVisibility.COMPANY}
          onUploadComplete={() => {
            window.location.reload()
          }}
        />
      )}

      {previewDocument && (
        <DocumentPreview
          document={previewDocument}
          onClose={() => setPreviewDocument(null)}
        />
      )}

      {moveDocument && (
        <MoveDocumentModal
          isOpen={!!moveDocument}
          onClose={() => setMoveDocument(null)}
          documentId={moveDocument.id}
          documentName={moveDocument.name}
          documentVisibility={moveDocument.visibility}
          currentFolderId={folderId}
          defaultVisibility={defaultVisibility}
          onMoveComplete={async (newFolderId) => {
            // RafraÃ®chir la page pour mettre Ã  jour la liste des documents
            router.refresh()
          }}
        />
      )}
    </>
  )
}


