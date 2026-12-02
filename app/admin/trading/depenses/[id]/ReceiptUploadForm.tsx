"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Upload, FileText, X, Trash2 } from "lucide-react"
import { updateExpense, deleteExpenseReceipt } from "@/app/actions/expense"
import { useRouter } from "next/navigation"

interface ReceiptUploadFormProps {
  expenseId: string
  currentDocument?: {
    id: string
    name: string
    url: string
    size?: number | null
  } | null
}

export function ReceiptUploadForm({ expenseId, currentDocument }: ReceiptUploadFormProps) {
  const [file, setFile] = useState<File | null>(null)
  const [fileName, setFileName] = useState<string>("")
  const [isUploading, setIsUploading] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string>("")
  const router = useRouter()

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0] || null
    setFile(selectedFile)
    setFileName(selectedFile?.name || "")
    setError("")

    if (selectedFile) {
      // Validation
      const maxSize = 10 * 1024 * 1024 // 10 MB
      if (selectedFile.size > maxSize) {
        setError("Le fichier est trop volumineux (max 10 MB)")
        setFile(null)
        setFileName("")
        return
      }

      const allowedTypes = [
        "application/pdf",
        "image/jpeg",
        "image/jpg",
        "image/png",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ]
      if (!allowedTypes.includes(selectedFile.type)) {
        setError("Type de fichier non autorisé. Formats acceptés : PDF, JPG, PNG, DOC, DOCX")
        setFile(null)
        setFileName("")
        return
      }
    }
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!file) {
      setError("Veuillez sélectionner un fichier")
      return
    }

    setIsUploading(true)
    setError("")

    try {
      const result = await updateExpense(expenseId, {
        receiptFile: file,
      })

      if (result.success) {
        router.refresh()
        setFile(null)
        setFileName("")
        // Réinitialiser l'input file
        const fileInput = document.getElementById("receiptFile") as HTMLInputElement
        if (fileInput) {
          fileInput.value = ""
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

  return (
    <div className="space-y-4">
      {currentDocument ? (
        <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-3">
            <FileText className="h-5 w-5 text-slate-600 dark:text-slate-400 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                {currentDocument.name}
              </p>
              {currentDocument.size && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {(currentDocument.size / 1024).toFixed(2)} KB
                </p>
              )}
            </div>
            <a
              href={currentDocument.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F] dark:hover:text-[#3E4E6F] underline"
            >
              Ouvrir
            </a>
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Aucun justificatif enregistré
        </p>
      )}

      {currentDocument && (
        <form
          action={async () => {
            setIsDeleting(true)
            setError("")
            try {
              const result = await deleteExpenseReceipt(expenseId)
              if (result.success) {
                router.refresh()
              } else {
                setError(result.error || "Erreur lors de la suppression")
              }
            } catch (err: any) {
              setError(err.message || "Erreur lors de la suppression")
            } finally {
              setIsDeleting(false)
            }
          }}
          className="mb-4"
        >
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={isDeleting}
            className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
          >
            <Trash2 className="h-4 w-4 mr-2" />
            {isDeleting ? "Suppression..." : "Supprimer le justificatif"}
          </Button>
        </form>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="receiptFile">
            {currentDocument ? "Remplacer le justificatif" : "Ajouter un justificatif"}
          </Label>
          <div className="flex gap-2">
            <Input
              id="receiptFile"
              name="receiptFile"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
              onChange={handleFileChange}
              className="cursor-pointer"
              disabled={isUploading}
            />
            {file && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setFile(null)
                  setFileName("")
                  setError("")
                }}
                disabled={isUploading}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
          {fileName && (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Fichier sélectionné : {fileName}
            </p>
          )}
          {error && (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          )}
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Formats acceptés : PDF, JPG, PNG, DOC, DOCX (max 10 MB)
          </p>
        </div>

        {file && (
          <Button type="submit" disabled={isUploading}>
            <Upload className="h-4 w-4 mr-2" />
            {isUploading ? "Upload en cours..." : currentDocument ? "Remplacer" : "Ajouter"}
          </Button>
        )}
      </form>
    </div>
  )
}
