"use client"

import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { FileText, Eye, Download, Trash2, Lock, Building2, Calendar, User, Folder, Share2, FolderOpen } from "lucide-react"
import { DocumentType, DocumentVisibility } from "@prisma/client"
import { DocumentPreview } from "./DocumentPreview"
import { useRouter, useSearchParams } from "next/navigation"
import { getDocumentThumbnail } from "@/lib/document-thumbnails"
import { DocumentContextMenu } from "./DocumentContextMenu"
import { InlineRename } from "./InlineRename"
import { MoveDocumentModal } from "./MoveDocumentModal"
import { updateAmenDocumentMetadata } from "@/app/actions/amen-document"
import { toast } from "sonner"
import { getDocumentPreviewUrl } from "@/lib/document-url"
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

interface DocumentsGridProps {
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

const isImage = (mimeType: string | null) => {
  return mimeType?.startsWith("image/") ?? false
}

const formatFileSize = (bytes: number | null) => {
  if (!bytes) return "-"
  if (bytes < 1024) return bytes + " B"
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + " KB"
  return (bytes / (1024 * 1024)).toFixed(2) + " MB"
}

export function DocumentsGrid({ documents, folderId, subfolders = [], defaultVisibility }: DocumentsGridProps) {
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
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
        {/* Afficher les sous-dossiers en premier */}
        {subfolders.map((subfolder) => (
          <div
            key={subfolder.id}
            onClick={() => handleFolderClick(subfolder.id)}
            className="group relative border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden cursor-pointer"
          >
            {/* Thumbnail/Preview */}
            <div className="relative h-32 w-full bg-gradient-to-br from-blue-100 to-blue-200 dark:from-blue-900 dark:to-blue-800 flex items-center justify-center overflow-hidden">
              {subfolder.visibility === "COMPANY" ? (
                <Building2 className="h-12 w-12 text-blue-600 dark:text-blue-400" />
              ) : (
                <Lock className="h-12 w-12 text-amber-600 dark:text-amber-400" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>

            {/* Content */}
            <div className="p-3">
              <div className="flex items-center gap-2 mb-1.5">
                <FolderOpen className="h-4 w-4 text-slate-500" />
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                  {subfolder.name}
                </h3>
              </div>
              <div className="flex items-center gap-1.5 mb-1.5">
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300">
                  Dossier
                </span>
              </div>
              <div className="space-y-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-1">
                  <Folder className="h-2.5 w-2.5" />
                  <span>{subfolder._count.documents + subfolder._count.children} Ã©lÃ©ment{subfolder._count.documents + subfolder._count.children > 1 ? 's' : ''}</span>
                </div>
              </div>
            </div>
          </div>
        ))}
        {documents.map((doc) => (
          <div
            key={doc.id}
            className="group relative border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden"
          >
            {/* Thumbnail/Preview */}
            <div className="relative h-32 w-full bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-700 dark:to-slate-800 flex items-center justify-center overflow-hidden">
              {isImage(doc.mimeType) ? (
                <Image
                  src={getDocumentPreviewUrl(doc.id)}
                  alt={doc.name}
                  fill
                  className="object-cover transition-transform duration-300 group-hover:scale-110"
                  unoptimized
                />
              ) : (
                <div className="p-4">
                  <Image
                    src={getDocumentThumbnail(doc, "small")}
                    alt={doc.name}
                    width={64}
                    height={64}
                    className="object-contain"
                    unoptimized
                  />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

              {/* Actions overlay */}
              <div className="absolute inset-0 flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => setPreviewDocument(doc)}
                  className="p-2 bg-white/90 dark:bg-slate-800/90 rounded-lg hover:bg-white dark:hover:bg-slate-700 transition-colors"
                  title="PrÃ©visualiser"
                >
                  <Eye className="h-4 w-4 text-slate-700 dark:text-slate-300" />
                </button>
                <div className="p-2 bg-white/90 dark:bg-slate-800/90 rounded-lg">
                  <DocumentContextMenu 
                    document={doc}
                    onMove={() => setMoveDocument(doc)}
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
            </div>

            {/* Content */}
            <div className="p-3">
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
                  className="mb-1.5"
                />
              ) : (
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1.5 line-clamp-2">
                  {doc.name}
                </h3>
              )}
              <div className="flex items-center gap-1.5 mb-1.5">
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                  {DOCUMENT_TYPE_LABELS[doc.type]}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  {formatFileSize(doc.size)}
                </span>
              </div>
              <div className="space-y-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                {doc.user && (
                  <div className="flex items-center gap-1">
                    <User className="h-2.5 w-2.5" />
                    <span className="truncate">{doc.user.name || doc.user.email}</span>
                  </div>
                )}
                <div className="flex items-center gap-1">
                  <Calendar className="h-2.5 w-2.5" />
                  <span>{new Date(doc.createdAt).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" })}</span>
                </div>
                {doc.dossier && (
                  <div className="flex items-center gap-1">
                    <Folder className="h-2.5 w-2.5" />
                    <Link
                      href={`/admin/trading/dossiers/${doc.dossier.id}`}
                      className="truncate hover:text-amen-primary dark:hover:text-amen-primary-light"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {doc.dossier.id.slice(0, 8)}...
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {documents.length === 0 && subfolders.length === 0 && (
        <div className="col-span-full">
          <DragDropZone
            folderId={folderId}
            defaultVisibility={defaultVisibility || DocumentVisibility.COMPANY}
            onUploadComplete={() => {
              window.location.reload()
            }}
          />
        </div>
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

