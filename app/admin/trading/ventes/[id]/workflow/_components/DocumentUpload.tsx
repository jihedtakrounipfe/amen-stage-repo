"use client"

import { useState } from "react"
import { Upload, File, X } from "lucide-react"
import { DocumentType } from "@prisma/client"
import { WorkflowStep } from "@/lib/prisma-enums"

interface Document {
  id: string
  name: string
  url: string
  documentType: DocumentType
  step: WorkflowStep
  receivedDate?: string
  createdAt: string
}

interface DocumentUploadProps {
  workflowId: string
  step: WorkflowStep
  documents: Document[]
  saleId: string
  saleNumber?: string
}

const documentTypeLabels: Record<DocumentType, string> = {
  PASSPORT: "Passeport",
  CIN: "Carte d'identité",
  CG: "Carte grise",
  BL: "Bill of Lading",
  OTHER: "Autre",
  CERTIFICAT_ORIGINE: "Certificat d'origine",
  CERTIFICAT_CONFORMITE: "Certificat de conformité",
  FACTURE_COMMERCIALE: "Facture commerciale",
  LISTE_COLISAGE: "Liste de colisage",
  CERTIFICAT_DOUANE: "Certificat douanier",
  AWB: "AWB",
  CMR: "CMR",
}

export function DocumentUpload({ workflowId, step, documents, saleId, saleNumber }: DocumentUploadProps) {
  const [uploading, setUploading] = useState(false)
  const [file, setFile] = useState<File | null>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0] || null
    setFile(selectedFile)
  }

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!file) {
      alert("Veuillez sélectionner un fichier")
      return
    }

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("workflowId", workflowId)
      formData.append("step", step)
      if (saleNumber) {
        formData.append("saleNumber", saleNumber)
      }

      const response = await fetch(`/api/workflow/${workflowId}/documents`, {
        method: "POST",
        body: formData,
      })
      
      if (response.ok) {
        window.location.reload()
      } else {
        const error = await response.json()
        alert(error.error || "Erreur lors de l'upload")
      }
    } catch (error) {
      console.error("Error uploading document:", error)
      alert("Erreur lors de l'upload du document")
    } finally {
      setUploading(false)
      setFile(null)
    }
  }

  const stepDocuments = documents.filter((doc) => doc.step === step)

  return (
    <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-4">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
        Documents - {step}
      </h3>

      {stepDocuments.length > 0 && (
        <div className="space-y-2 mb-4">
          {stepDocuments.map((doc) => (
            <div
              key={doc.id}
              className="flex items-center justify-between p-2 bg-slate-50 dark:bg-slate-700 rounded"
            >
              <div className="flex items-center gap-2">
                <File className="h-4 w-4 text-slate-500" />
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{doc.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {documentTypeLabels[doc.documentType]} •{" "}
                    {doc.receivedDate
                      ? new Date(doc.receivedDate).toLocaleDateString("fr-FR")
                      : new Date(doc.createdAt).toLocaleDateString("fr-FR")}
                  </div>
                </div>
              </div>
              <a
                href={doc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F]"
              >
                Voir
              </a>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleUpload} className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Fichier
          </label>
          <div className="flex gap-2">
            <input
              type="file"
              name="file"
              required
              onChange={handleFileChange}
              className="block w-full text-sm text-slate-500 dark:text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-[rgba(46,58,95,0.1)] file:text-[#2E3A5F] hover:file:bg-[rgba(46,58,95,0.15)] dark:file:bg-[rgba(62,78,111,0.2)] dark:file:text-[#5A6A8F] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={uploading}
            />
            {file && (
              <button
                type="button"
                onClick={() => {
                  setFile(null)
                  const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
                  if (fileInput) {
                    fileInput.value = ""
                  }
                }}
                disabled={uploading}
                className="px-3 py-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {file && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Fichier sélectionné : {file.name}
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={uploading || !file}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#3E4E6F] hover:bg-[#2E3A5F] text-white text-sm font-medium rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Upload className="h-4 w-4" />
          {uploading ? "Upload en cours..." : "Uploader le document"}
        </button>
      </form>
    </div>
  )
}


