"use client"

import { useState } from "react"
import { AlertCircle, FileText, Calendar, User, X } from "lucide-react"
import { uploadAmenDocument, replaceAmenDocument } from "@/app/actions/amen-document"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { DocumentVisibility } from "@prisma/client"

interface ConflictResolverProps {
  file: File
  folderId?: string | null
  defaultVisibility: DocumentVisibility
  existingDocument: {
    id: string
    name: string
    size: number | null
    createdAt: string
    user: {
      id: string
      email: string
      name: string | null
    } | null
  }
  onResolved: () => void
  onCancel: () => void
}

export function ConflictResolver({
  file,
  folderId,
  defaultVisibility,
  existingDocument,
  onResolved,
  onCancel,
}: ConflictResolverProps) {
  const router = useRouter()
  const [resolving, setResolving] = useState(false)
  const [action, setAction] = useState<"rename" | "replace" | null>(null)

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return "-"
    if (bytes < 1024) return bytes + " B"
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + " KB"
    return (bytes / (1024 * 1024)).toFixed(2) + " MB"
  }

  const handleRename = async () => {
    setResolving(true)
    setAction("rename")

    try {
      // Générer un nom unique en ajoutant un suffixe
      const fileExtension = file.name.split(".").pop() || ""
      const fileNameWithoutExt = file.name.replace(/\.[^/.]+$/, "")
      const timestamp = Date.now()
      const newName = `${fileNameWithoutExt}_${timestamp}.${fileExtension}`

      const formData = new FormData()
      formData.append("file", file)
      formData.append("type", "OTHER")
      formData.append("name", newName)
      formData.append("visibility", defaultVisibility)
      if (folderId) {
        formData.append("folderId", folderId)
      }

      const result = await uploadAmenDocument(formData)

      if (result.error) {
        toast.error(result.error)
      } else if (result.conflict) {
        // Nouveau conflit avec le nom renommé (peu probable mais possible)
        toast.error("Un conflit persiste après le renommage. Veuillez réessayer.")
      } else {
        toast.success(`Fichier uploadé avec le nom "${newName}"`)
        onResolved()
        router.refresh()
      }
    } catch (error: any) {
      toast.error(error.message || "Erreur lors de l'upload")
    } finally {
      setResolving(false)
      setAction(null)
    }
  }

  const handleReplace = async () => {
    if (!confirm(`Êtes-vous sûr de vouloir remplacer "${existingDocument.name}" ?`)) {
      return
    }

    setResolving(true)
    setAction("replace")

    try {
      const result = await replaceAmenDocument(existingDocument.id, file)

      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success("Document remplacé avec succès")
        onResolved()
        router.refresh()
      }
    } catch (error: any) {
      toast.error(error.message || "Erreur lors du remplacement")
    } finally {
      setResolving(false)
      setAction(null)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl dark:bg-slate-800">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              Conflit de nom
            </h2>
          </div>
          <button
            onClick={onCancel}
            disabled={resolving}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Un document avec le nom <span className="font-semibold">&quot;{existingDocument.name}&quot;</span> existe déjà dans ce dossier.
          </p>

          {/* Informations sur le fichier existant */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-700/50 p-4">
            <div className="flex items-start gap-3">
              <FileText className="h-5 w-5 text-slate-400 dark:text-slate-500 mt-0.5" />
              <div className="flex-1 space-y-2">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {existingDocument.name}
                  </p>
                  <div className="mt-1 flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1">
                      <FileText className="h-3 w-3" />
                      {formatFileSize(existingDocument.size)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {new Date(existingDocument.createdAt).toLocaleDateString("fr-FR")}
                    </span>
                    {existingDocument.user && (
                      <span className="flex items-center gap-1">
                        <User className="h-3 w-3" />
                        {existingDocument.user.name || existingDocument.user.email}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Informations sur le nouveau fichier */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-blue-50 dark:bg-blue-900/20 p-4">
            <div className="flex items-start gap-3">
              <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {file.name}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {formatFileSize(file.size)}
                </p>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2 pt-4">
            <button
              onClick={handleRename}
              disabled={resolving}
              className="w-full px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {resolving && action === "rename" ? "Renommage..." : "Renommer automatiquement"}
            </button>
            <button
              onClick={handleReplace}
              disabled={resolving}
              className="w-full px-4 py-2 text-sm font-medium text-white bg-amen-primary hover:bg-amen-primary-dark dark:bg-amen-primary-light dark:hover:bg-amen-primary-dark rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {resolving && action === "replace" ? "Remplacement..." : "Remplacer le fichier existant"}
            </button>
            <button
              onClick={onCancel}
              disabled={resolving}
              className="w-full px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Annuler
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}


