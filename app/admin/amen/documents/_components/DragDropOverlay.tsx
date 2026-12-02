"use client"

import { useState, useCallback, useEffect } from "react"
import { Upload } from "lucide-react"
import { uploadAmenDocument } from "@/app/actions/amen-document"
import { DocumentVisibility } from "@prisma/client"
import { toast } from "sonner"
import { MAX_FILE_SIZE, validateFile } from "@/lib/document-constants"

interface DragDropOverlayProps {
  folderId?: string | null
  defaultVisibility: DocumentVisibility
  onUploadComplete?: () => void
}

export function DragDropOverlay({ folderId, defaultVisibility, onUploadComplete }: DragDropOverlayProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [dragCounter, setDragCounter] = useState(0)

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

    let successCount = 0

    // Upload chaque fichier
    const uploadPromises = validFiles.map(async (file) => {
      try {
        const formData = new FormData()
        formData.append("file", file)
        formData.append("type", "OTHER")
        formData.append("name", file.name)
        formData.append("visibility", defaultVisibility)
        if (folderId) {
          formData.append("folderId", folderId)
        }

        const result = await uploadAmenDocument(formData)

        if (result.error) {
          toast.error(`Erreur lors de l'upload de "${file.name}": ${result.error}`)
        } else {
          successCount++
          toast.success(`"${file.name}" uploadÃ© avec succÃ¨s`)
        }
      } catch (error: any) {
        toast.error(`Erreur lors de l'upload de "${file.name}"`)
      }
    })

    await Promise.all(uploadPromises)

    // VÃ©rifier s'il y a eu des uploads rÃ©ussis
    if (successCount > 0) {
      setTimeout(() => {
        if (onUploadComplete) {
          onUploadComplete()
        } else {
          window.location.reload()
        }
      }, 500)
    }
  }, [folderId, defaultVisibility, onUploadComplete])

  const handleDragEnter = useCallback((e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    // VÃ©rifier que ce sont des fichiers qui sont glissÃ©s
    if (e.dataTransfer?.types.includes("Files")) {
      setDragCounter((prev) => {
        const newCount = prev + 1
        if (newCount === 1) {
          setIsDragging(true)
        }
        return newCount
      })
    }
  }, [])

  const handleDragLeave = useCallback((e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    setDragCounter((prev) => {
      const newCount = prev - 1
      if (newCount === 0) {
        setIsDragging(false)
      }
      return newCount
    })
  }, [])

  const handleDragOver = useCallback((e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  const handleDrop = useCallback((e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    setIsDragging(false)
    setDragCounter(0)

    const files = e.dataTransfer?.files
    if (files && files.length > 0) {
      processFiles(files)
    }
  }, [processFiles])

  useEffect(() => {
    // Ajouter les event listeners au document
    document.addEventListener("dragenter", handleDragEnter)
    document.addEventListener("dragleave", handleDragLeave)
    document.addEventListener("dragover", handleDragOver)
    document.addEventListener("drop", handleDrop)

    return () => {
      // Nettoyer les event listeners
      document.removeEventListener("dragenter", handleDragEnter)
      document.removeEventListener("dragleave", handleDragLeave)
      document.removeEventListener("dragover", handleDragOver)
      document.removeEventListener("drop", handleDrop)
    }
  }, [handleDragEnter, handleDragLeave, handleDragOver, handleDrop])

  if (!isDragging) {
    return null
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl p-12 border-4 border-dashed border-amen-primary dark:border-amen-primary-light max-w-md mx-4">
        <Upload className="h-16 w-16 mx-auto mb-6 text-amen-primary dark:text-amen-primary-light" />
        <p className="text-xl font-semibold text-slate-900 dark:text-slate-100 text-center mb-2">
          DÃ©posez les fichiers ici
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-400 text-center">
          Les fichiers seront ajoutÃ©s au dossier actuel
        </p>
      </div>
    </div>
  )
}
