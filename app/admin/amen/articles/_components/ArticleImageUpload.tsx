"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import { Upload, Image as ImageIcon, X, Trash2 } from "lucide-react"
import { uploadArticleImage, deleteArticleImage } from "@/app/actions/article"
import { useRouter } from "next/navigation"

interface ArticleImageUploadProps {
  articleId?: string
  currentImageUrl?: string | null
}

export function ArticleImageUpload({ articleId, currentImageUrl }: ArticleImageUploadProps) {
  const [file, setFile] = useState<File | null>(null)
  const [fileName, setFileName] = useState<string>("")
  const [isUploading, setIsUploading] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string>("")
  const [preview, setPreview] = useState<string | null>(currentImageUrl || null)
  const router = useRouter()

  // Synchroniser la preview avec currentImageUrl quand il change
  useEffect(() => {
    setPreview(currentImageUrl || null)
  }, [currentImageUrl])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0] || null
    setFile(selectedFile)
    setFileName(selectedFile?.name || "")
    setError("")

    if (selectedFile) {
      // Validation
      const maxSize = 5 * 1024 * 1024 // 5 MB
      if (selectedFile.size > maxSize) {
        setError("Le fichier est trop volumineux (max 5 MB)")
        setFile(null)
        setFileName("")
        return
      }

      const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"]
      if (!allowedTypes.includes(selectedFile.type)) {
        setError("Type de fichier non autorisé. Formats acceptés : JPG, PNG, WEBP")
        setFile(null)
        setFileName("")
        return
      }

      // CrÃ©er une preview
      const reader = new FileReader()
      reader.onloadend = () => {
        setPreview(reader.result as string)
      }
      reader.readAsDataURL(selectedFile)
    }
  }

  const handleSubmit = async () => {
    if (!file) {
      setError("Veuillez sÃ©lectionner un fichier")
      return
    }

    setIsUploading(true)
    setError("")

    try {
      const formData = new FormData()
      formData.append("file", file)
      if (articleId) {
        formData.append("articleId", articleId)
      }

      const result = await uploadArticleImage(formData)

      if (result.success) {
        // Si on a un articleId, rafraÃ®chir la page
        if (articleId) {
          router.refresh()
        }
        
        setFile(null)
        setFileName("")
        // RÃ©initialiser l'input file
        const fileInput = document.getElementById("articleImage") as HTMLInputElement
        if (fileInput) {
          fileInput.value = ""
        }
        if (result.url) {
          setPreview(result.url)
          // Mettre Ã  jour le champ hidden pour le formulaire de crÃ©ation
          const hiddenInput = document.getElementById("articleImageUrl") as HTMLInputElement
          if (hiddenInput) {
            hiddenInput.value = result.url
          }
        }
      } else {
        setError(result.error || "Erreur lors de l'upload")
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de l'upload")
    } finally {
      setIsUploading(false)
    }
  }

  const handleDelete = async () => {
    if (!articleId || !currentImageUrl) return

    if (!confirm("ÃŠtes-vous sÃ»r de vouloir supprimer cette image ?")) {
      return
    }

    setIsDeleting(true)
    setError("")
    try {
      const result = await deleteArticleImage(articleId)
      if (result.success) {
        router.refresh()
        setPreview(null)
      } else {
        setError(result.error || "Erreur lors de la suppression")
      }
    } catch (err: any) {
      setError(err.message || "Erreur lors de la suppression")
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-4">
      {preview && (
        <div className="relative inline-block">
          <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-3">
              <ImageIcon className="h-8 w-8 text-slate-600 dark:text-slate-400 flex-shrink-0" />
              <div className="flex-1 min-w-0 relative">
                <Image
                  src={preview}
                  alt="AperÃ§u"
                  width={256}
                  height={128}
                  className="max-w-full h-auto max-h-32 rounded-lg object-cover"
                  unoptimized
                />
                {currentImageUrl && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                    Image actuelle
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {currentImageUrl && articleId && (
        <div className="mb-4">
          <button
            type="button"
            onClick={handleDelete}
            disabled={isDeleting}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Trash2 className="h-4 w-4" />
            {isDeleting ? "Suppression..." : "Supprimer l'image"}
          </button>
        </div>
      )}

      <div className="space-y-4">
        <div className="space-y-2">
          <label htmlFor="articleImage" className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
            {currentImageUrl ? "Remplacer l'image" : "Ajouter une image"}
          </label>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Photo liée au sujet de l’article (FCR, douane, fiscalité…). Sans image, le site affiche un visuel thématique — pas une photo de stock générique.
          </p>
          <div className="flex gap-2">
            <input
              id="articleImage"
              name="articleImage"
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              onChange={handleFileChange}
              className="block w-full text-sm text-slate-900 dark:text-slate-100 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-amen-primary file:text-white hover:file:bg-amen-primary-dark dark:file:bg-amen-primary-light dark:hover:file:bg-amen-primary cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={isUploading}
            />
            {file && (
              <button
                type="button"
                onClick={() => {
                  setFile(null)
                  setFileName("")
                  setError("")
                  if (currentImageUrl) {
                    setPreview(currentImageUrl)
                  } else {
                    setPreview(null)
                  }
                }}
                disabled={isUploading}
                className="px-3 py-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {fileName && (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Fichier sÃ©lectionnÃ© : {fileName}
            </p>
          )}
          {error && (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          )}
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Formats acceptés : JPG, PNG, WEBP (max 5 MB)
          </p>
        </div>

        {file && (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isUploading}
            className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amen-primary via-amen-primary-dark to-amen-primary-light hover:from-amen-primary-dark hover:via-amen-primary hover:to-amen-primary-dark text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Upload className="h-4 w-4" />
            {isUploading ? "Upload en cours..." : currentImageUrl ? "Remplacer" : "Ajouter"}
          </button>
        )}
      </div>
    </div>
  )
}
