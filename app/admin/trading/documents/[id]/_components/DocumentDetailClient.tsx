"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Edit, Trash2, Eye, FileText, Download } from "lucide-react"
import Image from "next/image"
import { DocumentPreview } from "../../_components/DocumentPreview"
import { deleteTradingDocument } from "@/app/actions/document"
import { DocumentType, DocumentVisibility } from "@prisma/client"

interface Document {
  id: string
  name: string
  type: DocumentType
  size: number | null
  mimeType: string | null
  url: string
  visibility?: DocumentVisibility
  createdAt: Date | string
  updatedAt: Date | string
  user: {
    id: string
    email: string
    name: string | null
  } | null
  dossier: {
    id: string
  } | null
}

interface DocumentDetailClientProps {
  document: Document
  showActions?: boolean
}

const isImage = (mimeType: string | null) => {
  return mimeType?.startsWith("image/") ?? false
}

const isPDF = (mimeType: string | null) => {
  return mimeType === "application/pdf"
}

export function DocumentDetailClient({ document, showActions = false }: DocumentDetailClientProps) {
  const router = useRouter()
  const [showPreview, setShowPreview] = useState(false)
  const [showEdit, setShowEdit] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const canPreview = isImage(document.mimeType) || isPDF(document.mimeType)

  const handleDelete = async () => {
    if (!confirm("Êtes-vous sûr de vouloir supprimer ce document ? Cette action est irréversible.")) {
      return
    }

    setDeleting(true)
    try {
      const result = await deleteTradingDocument(document.id)
      if (result.error) {
        alert(result.error)
      } else {
        router.push("/admin/trading/documents")
      }
    } catch (error: any) {
      alert(error.message || "Erreur lors de la suppression")
    } finally {
      setDeleting(false)
    }
  }

  if (showActions) {
    return (
      <>
        <button
          onClick={() => setShowPreview(true)}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors"
        >
          <Eye className="h-4 w-4" />
          Prévisualiser
        </button>
        <button
          onClick={() => setShowEdit(true)}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors"
        >
          <Edit className="h-4 w-4" />
          Modifier
        </button>
        <button
          onClick={handleDelete}
          disabled={deleting}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Trash2 className="h-4 w-4" />
          {deleting ? "Suppression..." : "Supprimer"}
        </button>

        {showPreview && (
          <DocumentPreview
            document={document}
            onClose={() => setShowPreview(false)}
          />
        )}
      </>
    )
  }

  // Affichage de la prévisualisation
  return (
    <>
      {canPreview ? (
        <div className="w-full min-h-[400px] flex items-center justify-center bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700">
          {isImage(document.mimeType) ? (
            <div className="relative w-full max-w-full h-[600px] flex items-center justify-center">
              <Image
                src={document.url}
                alt={document.name}
                fill
                className="object-contain rounded-lg"
                unoptimized
              />
            </div>
          ) : isPDF(document.mimeType) ? (
            <iframe
              src={document.url}
              className="w-full h-[600px] rounded-lg border border-slate-200 dark:border-slate-700"
              title={document.name}
            />
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
          <div className="p-6 bg-slate-100 dark:bg-slate-700 rounded-full">
            <FileText className="h-12 w-12 text-slate-400 dark:text-slate-500" />
          </div>
          <div className="text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mb-1">
              Prévisualisation non disponible
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ce type de fichier ne peut pas être prévisualisé dans le navigateur
            </p>
          </div>
          <a
            href={document.url}
            download
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#3E4E6F] hover:bg-[#2E3A5F] dark:bg-[#5A6A8F] dark:hover:bg-[#4A5A7F] rounded-lg transition-colors"
          >
            <Download className="h-4 w-4" />
            Télécharger pour ouvrir
          </a>
        </div>
      )}
    </>
  )
}

