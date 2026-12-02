"use client"

import { useState, useRef } from "react"
import { Upload, File, X, AlertCircle, CheckCircle2 } from "lucide-react"
import { DocumentType } from "@prisma/client"
import { uploadAmenDocument } from "@/app/actions/amen-document"
import { useRouter } from "next/navigation"
import { MAX_FILE_SIZE, ALLOWED_MIME_TYPES, validateFile } from "@/lib/document-constants"

interface DocumentUploadProps {
  onClose: () => void
  dossierId?: string | null
  folderId?: string | null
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


export function DocumentUpload({ onClose, dossierId, folderId }: DocumentUploadProps) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [dragActive, setDragActive] = useState(false)

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true)
    } else if (e.type === "dragleave") {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0])
    }
  }

  const handleFileSelect = (file: File) => {
    setError(null)
    setSuccess(false)

    // Validation complÃ¨te du fichier
    const validation = validateFile(file)
    if (!validation.valid) {
      setError(validation.error || "Fichier invalide")
      return
    }

    setSelectedFile(file)
  }

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelect(e.target.files[0])
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setSuccess(false)

    if (!selectedFile) {
      setError("Veuillez sÃ©lectionner un fichier")
      return
    }

    const formData = new FormData(e.currentTarget)
    formData.append("file", selectedFile)

    setUploading(true)

    try {
      const result = await uploadAmenDocument(formData)

      if (result.error) {
        setError(result.error)
      } else {
        setSuccess(true)
        setTimeout(() => {
          router.refresh()
          onClose()
        }, 1500)
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de l'upload du document")
    } finally {
      setUploading(false)
    }
  }

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B"
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + " KB"
    return (bytes / (1024 * 1024)).toFixed(2) + " MB"
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70">
      <div className="relative w-full max-w-2xl mx-4 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Uploader un document
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Zone de drag & drop */}
          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              dragActive
                ? "border-amen-primary dark:border-amen-primary-light bg-[rgba(62,78,111,0.05)] dark:bg-[rgba(62,78,111,0.1)]"
                : "border-slate-300 dark:border-slate-600 hover:border-slate-400 dark:hover:border-slate-500"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileInputChange}
              accept={ALLOWED_MIME_TYPES.join(",")}
              className="hidden"
            />

            {selectedFile ? (
              <div className="space-y-3">
                <div className="flex items-center justify-center">
                  <div className="p-3 bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.2)] rounded-lg">
                    <File className="h-8 w-8 text-amen-primary dark:text-amen-primary-light" />
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {formatFileSize(selectedFile.size)} • {selectedFile.type}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null)
                    if (fileInputRef.current) {
                      fileInputRef.current.value = ""
                    }
                  }}
                  className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
                >
                  Changer de fichier
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-center">
                  <div className="p-3 bg-slate-100 dark:bg-slate-700 rounded-lg">
                    <Upload className="h-8 w-8 text-slate-400 dark:text-slate-500" />
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Glissez-dÃ©posez un fichier ici
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    ou cliquez pour sÃ©lectionner
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-amen-primary dark:text-amen-primary-light bg-[rgba(46,58,95,0.1)] dark:bg-[rgba(62,78,111,0.2)] rounded-lg hover:bg-[rgba(46,58,95,0.15)] dark:hover:bg-[rgba(62,78,111,0.3)] transition-colors"
                >
                  <Upload className="h-4 w-4" />
                  Sélectionner un fichier
                </button>
                <p className="text-xs text-slate-400 dark:text-slate-500">
                  Taille max: {MAX_FILE_SIZE / (1024 * 1024)}MB â€¢ Types: Images, PDF, Documents Office
                </p>
              </div>
            )}
          </div>

          {/* Formulaire */}
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Type de document <span className="text-red-500">*</span>
              </label>
              <select
                name="type"
                required
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              >
                <option value="">Sélectionner un type</option>
                {Object.entries(DOCUMENT_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Nom du document <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="name"
                required
                defaultValue={selectedFile?.name.replace(/\.[^/.]+$/, "") || ""}
                placeholder="ex: BL-2024-001"
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
              />
            </div>
          </div>

          {/* VisibilitÃ© */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              VisibilitÃ© <span className="text-red-500">*</span>
            </label>
            <select
              name="visibility"
              required
              defaultValue="COMPANY"
              className="w-full h-10 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-amen-primary dark:focus:border-amen-primary-light focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
            >
              <option value="COMPANY">ðŸ¢ Entreprise - Visible par tous les utilisateurs</option>
              <option value="PRIVATE">ðŸ”’ PrivÃ© - Visible uniquement par moi</option>
            </select>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Les documents privés ne sont accessibles que par vous. Les documents entreprise sont visibles par tous les utilisateurs autorisés.
            </p>
          </div>

          {dossierId && (
            <input type="hidden" name="dossierId" value={dossierId} />
          )}

          {/* Messages d'erreur/succÃ¨s */}
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
              <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 flex-shrink-0" />
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
              <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400 flex-shrink-0" />
              <p className="text-sm text-green-600 dark:text-green-400">
                Document uploadÃ© avec succÃ¨s!
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-amen-primary hover:bg-amen-primary-dark dark:bg-amen-primary-light dark:hover:bg-amen-primary-dark rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {uploading ? (
                <>
                  <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Upload en cours...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  Uploader
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

