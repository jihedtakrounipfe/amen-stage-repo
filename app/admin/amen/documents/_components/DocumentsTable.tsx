"use client"

import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { FileText, Eye, ArrowUpDown, ArrowUp, ArrowDown, Folder, Building2, Lock } from "lucide-react"
import { DocumentType, DocumentVisibility } from "@prisma/client"
import { DocumentPreview } from "./DocumentPreview"
import { useRouter, useSearchParams } from "next/navigation"
import { getDocumentThumbnail } from "@/lib/document-thumbnails"
import { DocumentContextMenu } from "./DocumentContextMenu"
import { InlineRename } from "./InlineRename"
import { MoveDocumentModal } from "./MoveDocumentModal"
import { useDocumentSelection } from "./DocumentSelector"
import { getDocumentPreviewUrl } from "@/lib/document-url"
import { DragDropZone } from "./DragDropZone"
import { updateAmenDocumentMetadata } from "@/app/actions/amen-document"
import { toast } from "sonner"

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

interface DocumentsTableProps {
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

type SortField = "name" | "type" | "size" | "createdAt" | "client"
type SortDirection = "asc" | "desc"

export function DocumentsTable({ documents, folderId, subfolders = [], defaultVisibility }: DocumentsTableProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [sortField, setSortField] = useState<SortField>("createdAt")
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc")
  const [previewDocument, setPreviewDocument] = useState<Document | null>(null)
  const [renamingDocumentId, setRenamingDocumentId] = useState<string | null>(null)
  const [moveDocument, setMoveDocument] = useState<Document | null>(null)
  const { selectedIds, toggle, isSelected, clearSelection, add } = useDocumentSelection()

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return "-"
    if (bytes < 1024) return bytes + " B"
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + " KB"
    return (bytes / (1024 * 1024)).toFixed(2) + " MB"
  }

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      setSortField(field)
      setSortDirection("asc")
    }
  }

  const sortedDocuments = [...documents].sort((a, b) => {
    let aValue: any
    let bValue: any

    switch (sortField) {
      case "name":
        aValue = a.name.toLowerCase()
        bValue = b.name.toLowerCase()
        break
      case "type":
        aValue = a.type
        bValue = b.type
        break
      case "size":
        aValue = a.size || 0
        bValue = b.size || 0
        break
      case "createdAt":
        aValue = new Date(a.createdAt).getTime()
        bValue = new Date(b.createdAt).getTime()
        break
      case "client":
        aValue = (a.user?.email || a.user?.name || "").toLowerCase()
        bValue = (b.user?.email || b.user?.name || "").toLowerCase()
        break
      default:
        return 0
    }

    if (aValue < bValue) return sortDirection === "asc" ? -1 : 1
    if (aValue > bValue) return sortDirection === "asc" ? 1 : -1
    return 0
  })


  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 ml-1 text-slate-400" />
    }
    return sortDirection === "asc" ? (
      <ArrowUp className="h-3.5 w-3.5 ml-1 text-amen-primary dark:text-amen-primary-light" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 ml-1 text-amen-primary dark:text-amen-primary-light" />
    )
  }

  return (
    <>
      <div className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden">
        <div className="border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-[rgba(46,58,95,0.1)] via-[rgba(46,58,95,0.08)] to-[rgba(46,58,95,0.1)] dark:from-[rgba(62,78,111,0.2)] dark:via-[rgba(62,78,111,0.15)] dark:to-[rgba(62,78,111,0.2)] px-6 py-4">
          <h2 className="flex items-center gap-2.5 text-lg font-semibold text-slate-900 dark:text-slate-100">
            <div className="p-1.5 bg-gradient-to-br from-amen-primary to-amen-primary-light dark:from-amen-primary-light dark:to-amen-primary rounded-lg">
              <FileText className="h-4 w-4 text-white" />
            </div>
            Liste des documents ({sortedDocuments.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50">
                <th className="py-3.5 px-6 text-left w-12">
                  <input
                    type="checkbox"
                    checked={selectedIds.size === documents.length && documents.length > 0}
                    onChange={() => {
                      if (selectedIds.size === documents.length) {
                        clearSelection()
                      } else {
                        documents.forEach((d) => toggle(d.id, true))
                      }
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-amen-primary focus:ring-amen-primary dark:border-slate-600 dark:bg-slate-700"
                  />
                </th>
                <th className="py-3.5 px-6 text-left">
                  <button
                    onClick={() => handleSort("name")}
                    className="flex items-center text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider hover:text-amen-primary dark:hover:text-amen-primary-light transition-colors"
                  >
                    Nom
                    <SortIcon field="name" />
                  </button>
                </th>
                <th className="py-3.5 px-6 text-left">
                  <button
                    onClick={() => handleSort("type")}
                    className="flex items-center text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider hover:text-amen-primary dark:hover:text-amen-primary-light transition-colors"
                  >
                    Type
                    <SortIcon field="type" />
                  </button>
                </th>
                <th className="py-3.5 px-6 text-left">
                  <button
                    onClick={() => handleSort("size")}
                    className="flex items-center text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider hover:text-amen-primary dark:hover:text-amen-primary-light transition-colors"
                  >
                    Taille
                    <SortIcon field="size" />
                  </button>
                </th>
                <th className="py-3.5 px-6 text-left">
                  <button
                    onClick={() => handleSort("client")}
                    className="flex items-center text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider hover:text-amen-primary dark:hover:text-amen-primary-light transition-colors"
                  >
                    Client
                    <SortIcon field="client" />
                  </button>
                </th>
                <th className="py-3.5 px-6 text-left">Dossier</th>
                <th className="py-3.5 px-6 text-left">
                  <button
                    onClick={() => handleSort("createdAt")}
                    className="flex items-center text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider hover:text-amen-primary dark:hover:text-amen-primary-light transition-colors"
                  >
                    Date crÃ©ation
                    <SortIcon field="createdAt" />
                  </button>
                </th>
                <th className="py-3.5 px-6 text-left text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-slate-800 divide-y divide-slate-100 dark:divide-slate-700">
              {/* Afficher les sous-dossiers en premier */}
              {subfolders.map((subfolder) => {
                const handleFolderClick = () => {
                  const params = new URLSearchParams(searchParams.toString())
                  params.set("folderId", subfolder.id)
                  params.delete("page")
                  router.push(`/admin/amen/documents?${params.toString()}`)
                }
                return (
                  <tr
                    key={subfolder.id}
                    className="transition-all duration-150 hover:bg-gradient-to-r hover:from-[rgba(46,58,95,0.1)] hover:to-[rgba(46,58,95,0.08)] dark:hover:from-[rgba(62,78,111,0.2)] dark:hover:to-[rgba(62,78,111,0.15)] group cursor-pointer"
                    onClick={handleFolderClick}
                  >
                    <td className="py-4 px-6">
                      <input
                        type="checkbox"
                        onClick={(e) => e.stopPropagation()}
                        className="h-4 w-4 rounded border-slate-300 text-amen-primary focus:ring-amen-primary dark:border-slate-600 dark:bg-slate-700"
                      />
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="relative w-10 h-10 flex-shrink-0 bg-gradient-to-br from-blue-100 to-blue-200 dark:from-blue-900 dark:to-blue-800 rounded-lg flex items-center justify-center">
                          {subfolder.visibility === "COMPANY" ? (
                            <Building2 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                          ) : (
                            <Lock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Folder className="h-4 w-4 text-slate-500" />
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {subfolder.name}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                        Dossier
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="text-sm text-slate-400 dark:text-slate-500 italic">-</span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="text-sm text-slate-400 dark:text-slate-500 italic">-</span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="text-sm text-slate-400 dark:text-slate-500 italic">-</span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="text-sm text-slate-400 dark:text-slate-500 italic">-</span>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {subfolder._count.documents + subfolder._count.children} Ã©lÃ©ment{subfolder._count.documents + subfolder._count.children > 1 ? 's' : ''}
                        </span>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {sortedDocuments.map((doc) => (
                <tr
                  key={doc.id}
                  className={`transition-all duration-150 hover:bg-gradient-to-r hover:from-[rgba(46,58,95,0.1)] hover:to-[rgba(46,58,95,0.08)] dark:hover:from-[rgba(62,78,111,0.2)] dark:hover:to-[rgba(62,78,111,0.15)] group ${
                    isSelected(doc.id) ? "bg-[rgba(62,78,111,0.1)] dark:bg-[rgba(62,78,111,0.2)]" : ""
                  }`}
                >
                  <td className="py-4 px-6">
                    <input
                      type="checkbox"
                      checked={isSelected(doc.id)}
                      onChange={() => toggle(doc.id)}
                      onClick={(e) => e.stopPropagation()}
                      className="h-4 w-4 rounded border-slate-300 text-amen-primary focus:ring-amen-primary dark:border-slate-600 dark:bg-slate-700"
                    />
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-3">
                      <div className="relative w-10 h-10 flex-shrink-0 bg-slate-100 dark:bg-slate-700 rounded-lg overflow-hidden">
                        {doc.mimeType?.startsWith("image/") ? (
                          <Image
                            src={getDocumentPreviewUrl(doc.id)}
                            alt={doc.name}
                            fill
                            className="object-cover"
                            unoptimized
                          />
                        ) : (
                          <Image
                            src={getDocumentThumbnail(doc, "small")}
                            alt={doc.name}
                            fill
                            className="object-contain p-1"
                            unoptimized
                          />
                        )}
                      </div>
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
                        <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {doc.name}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-600">
                        {DOCUMENT_TYPE_LABELS[doc.type]}
                      </span>
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <span className="text-sm text-slate-600 dark:text-slate-300">
                      {formatFileSize(doc.size)}
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    {doc.user ? (
                      <Link
                        href={`/admin/trading/clients/${doc.user.id}`}
                        className="text-sm text-amen-primary dark:text-amen-primary-light hover:underline"
                      >
                        {doc.user.name || doc.user.email}
                      </Link>
                    ) : (
                      <span className="text-sm text-slate-400 dark:text-slate-500 italic">-</span>
                    )}
                  </td>
                  <td className="py-4 px-6">
                    {doc.dossier ? (
                      <Link
                        href={`/admin/trading/dossiers/${doc.dossier.id}`}
                        className="text-xs font-mono text-amen-primary dark:text-amen-primary-light bg-slate-50 dark:bg-slate-700 px-2 py-1 rounded border border-slate-200 dark:border-slate-600 hover:underline"
                      >
                        {doc.dossier.id.slice(0, 8)}...
                      </Link>
                    ) : (
                      <span className="text-sm text-slate-400 dark:text-slate-500 italic">-</span>
                    )}
                  </td>
                  <td className="py-4 px-6">
                    <span className="text-sm text-slate-600 dark:text-slate-300">
                      {new Date(doc.createdAt).toLocaleDateString("fr-FR", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setPreviewDocument(doc)}
                        className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-amen-primary dark:hover:text-amen-primary-light transition-colors"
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
                  </td>
                </tr>
              ))}
              {!sortedDocuments.length && subfolders.length === 0 && (
                <tr>
                  <td className="p-0" colSpan={8}>
                    <DragDropZone
                      folderId={folderId}
                      defaultVisibility={defaultVisibility || DocumentVisibility.COMPANY}
                      onUploadComplete={() => {
                        window.location.reload()
                      }}
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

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

