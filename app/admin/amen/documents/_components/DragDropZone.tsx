"use client"

import { useState, useCallback, useRef } from "react"
import { Upload, X, CheckCircle2, AlertCircle, Loader2 } from "lucide-react"
import { uploadAmenDocument } from "@/app/actions/amen-document"
import { DocumentVisibility } from "@prisma/client"
import { toast } from "sonner"
import { ConflictResolver } from "./ConflictResolver"
import { MAX_FILE_SIZE, validateFile } from "@/lib/document-constants"

interface DragDropZoneProps {
  folderId?: string | null
  defaultVisibility: DocumentVisibility
  onUploadComplete?: () => void
}

interface UploadProgress {
  file: File
  progress: number
  status: "uploading" | "success" | "error" | "conflict"
  error?: string
  conflict?: any
}

export function DragDropZone({ folderId, defaultVisibility, onUploadComplete }: DragDropZoneProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [uploads, setUploads] = useState<UploadProgress[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }, [])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  const processFiles = useCallback(async (files: FileList | File[]) => {
    const fileArray = Array.from(files)
    
    // Filtrer les fichiers valides
    const validFiles = fileArray.filter((file) => {
      const validation = validateFile(file)
      if (!validation.valid) {
        toast.error(`"${file.name}": ${validation.error}`)
        return false
      }
      return true
    })

    if (validFiles.length === 0) {
      return
    }

    // Initialiser les uploads
    const initialUploads: UploadProgress[] = validFiles.map((file) => ({
      file,
      progress: 0,
      status: "uploading" as const,
    }))
    setUploads(initialUploads)

    // Suivre les uploads rÃ©ussis
    let successCount = 0

    // Upload chaque fichier
    const uploadPromises = validFiles.map(async (file, index) => {
      try {
        const formData = new FormData()
        formData.append("file", file)
        formData.append("type", "OTHER") // Type par dÃ©faut, peut Ãªtre amÃ©liorÃ©
        formData.append("name", file.name)
        formData.append("visibility", defaultVisibility)
        if (folderId) {
          formData.append("folderId", folderId)
        }

        const result = await uploadAmenDocument(formData)

        if (result.error) {
          setUploads((prev) => {
            const updated = [...prev]
            updated[index] = {
              ...updated[index],
              status: "error",
              error: result.error || "Erreur inconnue",
            }
            return updated
          })
          toast.error(`Erreur lors de l'upload de "${file.name}": ${result.error}`)
        } else if (result.conflict) {
          // Conflit dÃ©tectÃ© - marquer comme conflit pour afficher le rÃ©solveur
          setUploads((prev) => {
            const updated = [...prev]
            updated[index] = {
              ...updated[index],
              status: "conflict",
              conflict: result.existingDocument,
            }
            return updated
          })
        } else {
          successCount++
          setUploads((prev) => {
            const updated = [...prev]
            updated[index] = {
              ...updated[index],
              progress: 100,
              status: "success",
            }
            return updated
          })
          toast.success(`"${file.name}" uploadÃ© avec succÃ¨s`)
        }
      } catch (error: any) {
        setUploads((prev) => {
          const updated = [...prev]
          updated[index] = {
            ...updated[index],
            status: "error",
            error: error.message || "Erreur inconnue",
          }
          return updated
        })
        toast.error(`Erreur lors de l'upload de "${file.name}"`)
      }
    })

    await Promise.all(uploadPromises)

    // VÃ©rifier s'il y a eu des uploads rÃ©ussis
    if (successCount > 0) {
      // RafraÃ®chir la page aprÃ¨s un court dÃ©lai pour laisser le temps aux toasts
      setTimeout(() => {
        // Forcer un rechargement complet de la page pour s'assurer que les nouveaux documents apparaissent
        window.location.reload()
        if (onUploadComplete) {
          onUploadComplete()
        }
      }, 1500)
    } else {
      // Si aucun upload n'a rÃ©ussi, nettoyer immÃ©diatement
      setTimeout(() => {
        setUploads([])
      }, 2000)
    }
  }, [folderId, defaultVisibility, onUploadComplete])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(false)

      const files = e.dataTransfer.files
      if (files.length > 0) {
        processFiles(files)
      }
    },
    [processFiles]
  )

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files
      if (files && files.length > 0) {
        processFiles(files)
      }
      // Reset input
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    },
    [processFiles]
  )

  const handleClick = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  // Trouver les uploads en conflit
  const conflictUpload = uploads.find((u) => u.status === "conflict")

  // Si des uploads sont en cours, afficher la barre de progression
  if (uploads.length > 0 && !conflictUpload) {
    return (
      <div className="space-y-2 p-4 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
            Upload en cours ({uploads.length} fichier{uploads.length > 1 ? "s" : ""})
          </h3>
          <button
            onClick={() => setUploads([])}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {uploads.map((upload, index) => (
          <div key={index} className="space-y-1">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-700 dark:text-slate-300 truncate flex-1 mr-2">
                {upload.file.name}
              </span>
              {upload.status === "uploading" && (
                <Loader2 className="h-4 w-4 animate-spin text-amen-primary dark:text-amen-primary-light" />
              )}
              {upload.status === "success" && (
                <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
              )}
              {upload.status === "error" && (
                <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
              )}
            </div>
            {upload.status === "uploading" && (
              <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1.5">
                <div
                  className="bg-amen-primary dark:bg-amen-primary-light h-1.5 rounded-full transition-all duration-300"
                  style={{ width: `${upload.progress}%` }}
                />
              </div>
            )}
            {upload.status === "error" && upload.error && (
              <p className="text-xs text-red-600 dark:text-red-400">{upload.error}</p>
            )}
          </div>
        ))}
      </div>
    )
  }

  // Afficher le rÃ©solveur de conflit si nÃ©cessaire
  if (conflictUpload && conflictUpload.conflict) {
    return (
      <>
        <ConflictResolver
          file={conflictUpload.file}
          folderId={folderId}
          defaultVisibility={defaultVisibility}
          existingDocument={conflictUpload.conflict}
          onResolved={() => {
            // Retirer l'upload en conflit de la liste
            setUploads((prev) => prev.filter((u) => u !== conflictUpload))
            // RafraÃ®chir aprÃ¨s rÃ©solution
            setTimeout(() => {
              window.location.reload()
              if (onUploadComplete) {
                onUploadComplete()
              }
            }, 500)
          }}
          onCancel={() => {
            // Retirer l'upload en conflit de la liste
            setUploads((prev) => prev.filter((u) => u !== conflictUpload))
          }}
        />
      </>
    )
  }

  return (
    <>
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleClick}
        className={`
          relative border-2 border-dashed rounded-lg p-8 text-center cursor-pointer
          transition-all duration-200
          ${
            isDragging
              ? "border-amen-primary dark:border-amen-primary-light bg-amen-primary/10 dark:bg-amen-primary-light/10"
              : "border-slate-300 dark:border-slate-600 hover:border-amen-primary dark:hover:border-amen-primary-light hover:bg-slate-50 dark:hover:bg-slate-800/50"
          }
        `}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={handleFileInput}
          className="hidden"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.gif,.webp"
        />
        <Upload className={`h-12 w-12 mx-auto mb-4 ${isDragging ? "text-amen-primary dark:text-amen-primary-light" : "text-slate-400 dark:text-slate-500"}`} />
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mb-1">
          {isDragging ? "DÃ©posez les fichiers ici" : "Glissez-dÃ©posez des fichiers ici"}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          ou cliquez pour sÃ©lectionner des fichiers
        </p>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">
          Taille maximale: 10MB par fichier
        </p>
      </div>
    </>
  )
}

