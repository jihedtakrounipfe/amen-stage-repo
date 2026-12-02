"use client"

import { X, Download, FileText, Calendar, User, Folder, File } from "lucide-react"
import Link from "next/link"
import Image from "next/image"
import { getDocumentDownloadUrl, getDocumentPreviewUrl } from "@/lib/document-url"

interface Document {
  id: string
  name: string
  type: string
  size: number | null
  mimeType: string | null
  url: string
  visibility?: string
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

interface DocumentPreviewProps {
  document: Document
  onClose: () => void
}

const formatFileSize = (bytes: number | null) => {
  if (!bytes) return "-"
  if (bytes < 1024) return bytes + " B"
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + " KB"
  return (bytes / (1024 * 1024)).toFixed(2) + " MB"
}

const isImage = (mimeType: string | null) => {
  return mimeType?.startsWith("image/") ?? false
}

const isPDF = (mimeType: string | null) => {
  return mimeType === "application/pdf"
}

export function DocumentPreview({ document, onClose }: DocumentPreviewProps) {
  const canPreview = isImage(document.mimeType) || isPDF(document.mimeType)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 dark:bg-black/80">
      <div className="relative w-full max-w-5xl mx-4 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.2)] rounded-lg">
              <FileText className="h-5 w-5 text-amen-primary dark:text-amen-primary-light" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {document.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {formatFileSize(document.size)} • {document.mimeType || "Type inconnu"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={getDocumentDownloadUrl(document.id, true)}
              download
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-amen-primary dark:text-amen-primary-light bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.2)] border border-[rgba(46,58,95,0.3)] dark:border-[rgba(62,78,111,0.4)] rounded-lg hover:bg-[rgba(46,58,95,0.15)] dark:hover:bg-[rgba(62,78,111,0.3)] transition-colors"
            >
              <Download className="h-4 w-4" />
              Télécharger
            </a>
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-6">
          {canPreview ? (
            <div className="w-full h-full min-h-[400px] flex items-center justify-center bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700">
              {isImage(document.mimeType) ? (
                <div className="relative w-full max-w-full h-[70vh] flex items-center justify-center">
                  <Image
                    src={getDocumentPreviewUrl(document.id)}
                    alt={document.name}
                    fill
                    className="object-contain rounded-lg"
                    unoptimized
                  />
                </div>
              ) : isPDF(document.mimeType) ? (
                <iframe
                  src={getDocumentPreviewUrl(document.id)}
                  className="w-full h-[70vh] rounded-lg border border-slate-200 dark:border-slate-700"
                  title={document.name}
                />
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
              <div className="p-6 bg-slate-100 dark:bg-slate-700 rounded-full">
                <File className="h-12 w-12 text-slate-400 dark:text-slate-500" />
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
                href={getDocumentDownloadUrl(document.id, true)}
                download
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-amen-primary hover:bg-amen-primary-dark dark:bg-amen-primary-light dark:hover:bg-amen-primary-dark rounded-lg transition-colors"
              >
                <Download className="h-4 w-4" />
                Télécharger pour ouvrir
              </a>
            </div>
          )}
        </div>

        {/* Metadata */}
        <div className="border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-start gap-3">
              <div className="p-1.5 bg-white dark:bg-slate-800 rounded-lg">
                <Calendar className="h-4 w-4 text-slate-500 dark:text-slate-400" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                  Date de création
                </p>
                <p className="text-sm text-slate-900 dark:text-slate-100 mt-0.5">
                  {new Date(document.createdAt).toLocaleDateString("fr-FR", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>
            </div>

            {document.user && (
              <div className="flex items-start gap-3">
                <div className="p-1.5 bg-white dark:bg-slate-800 rounded-lg">
                  <User className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                    Client
                  </p>
                  <Link
                    href={`/admin/trading/clients/${document.user.id}`}
                    className="text-sm text-amen-primary dark:text-amen-primary-light hover:underline mt-0.5 block"
                  >
                    {document.user.name || document.user.email}
                  </Link>
                </div>
              </div>
            )}

            {document.dossier && (
              <div className="flex items-start gap-3">
                <div className="p-1.5 bg-white dark:bg-slate-800 rounded-lg">
                  <Folder className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                    Dossier
                  </p>
                  <Link
                    href={`/admin/trading/dossiers/${document.dossier.id}`}
                    className="text-sm text-amen-primary dark:text-amen-primary-light hover:underline mt-0.5 block"
                  >
                    {document.dossier.id.slice(0, 8)}...
                  </Link>
                </div>
              </div>
            )}

            <div className="flex items-start gap-3">
              <div className="p-1.5 bg-white dark:bg-slate-800 rounded-lg">
                <FileText className="h-4 w-4 text-slate-500 dark:text-slate-400" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                  Type
                </p>
                <p className="text-sm text-slate-900 dark:text-slate-100 mt-0.5">
                  {document.type}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

