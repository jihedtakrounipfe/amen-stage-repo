'use client'

import { useState } from 'react'
import { Upload, FileText, Loader2 } from 'lucide-react'
import { createVersionFromDocument } from '@/app/actions/vehicle-version'
import { useRouter } from 'next/navigation'

export function VersionImportDialog() {
  const [isOpen, setIsOpen] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [extractedData, setExtractedData] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const router = useRouter()

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      setFile(selectedFile)
      setError(null)
      setExtractedData(null)
    }
  }

  const handleImport = async () => {
    if (!file) {
      setError('Veuillez sélectionner un fichier')
      return
    }

    // Récupérer les valeurs du formulaire
    const brandInput = document.querySelector('input[name="brand"], select[name="brand"]') as HTMLInputElement | HTMLSelectElement
    const modelInput = document.querySelector('input[name="model"]') as HTMLInputElement
    const yearInput = document.querySelector('input[name="year"], select[name="year"]') as
      | HTMLInputElement
      | HTMLSelectElement
      | null
    const versionInput = document.querySelector('input[name="version"]') as HTMLInputElement

    const brand = brandInput?.value || ''
    const model = modelInput?.value || ''
    const year = yearInput?.value ? parseInt(yearInput.value) : null
    const version = versionInput?.value || ''

    if (!brand || !model || !version) {
      setError('Veuillez d\'abord remplir les champs Marque, Modèle et Version')
      return
    }

    setIsUploading(true)
    setIsAnalyzing(true)
    setError(null)

    try {
      const result = await createVersionFromDocument(file, brand, model, year, version)

      if (result.success) {
        // Pré-remplir les champs avec les données extraites
        if (result.extractedData) {
          setExtractedData(result.extractedData)
          
          // Pré-remplir technicalInfo
          if (result.extractedData.technicalInfo) {
            const techInput = document.getElementById('vehicleTechnicalInfo') as HTMLInputElement
            if (techInput) {
              techInput.value = JSON.stringify(result.extractedData.technicalInfo)
            }
          }

          // Pré-remplir pricingInfo
          if (result.extractedData.pricingInfo) {
            const pricingInput = document.getElementById('vehiclePricingInfo') as HTMLInputElement
            if (pricingInput) {
              pricingInput.value = JSON.stringify(result.extractedData.pricingInfo)
            }
          }

          // Pré-remplir basePrice
          if (result.extractedData.pricingInfo?.cifPrice || result.extractedData.pricingInfo?.fobPrice || result.extractedData.pricingInfo?.exwPrice) {
            const basePriceInput = document.querySelector('input[name="basePrice"]') as HTMLInputElement
            if (basePriceInput) {
              basePriceInput.value = String(
                result.extractedData.pricingInfo.cifPrice || 
                result.extractedData.pricingInfo.fobPrice || 
                result.extractedData.pricingInfo.exwPrice || 
                0
              )
            }
          }

          // Rediriger vers la page d'édition de la version créée
          if (result.data?.id) {
            router.push(`/admin/trading/vehicles/versions/${result.data.id}`)
          }
        }
      } else {
        setError(result.error || 'Erreur lors de l\'import')
        if (result.extractedData) {
          setExtractedData(result.extractedData)
        }
      }
    } catch (err: any) {
      setError(err.message || 'Erreur lors de l\'import')
    } finally {
      setIsUploading(false)
      setIsAnalyzing(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="inline-flex items-center gap-2 px-4 py-2 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 text-sm font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
        >
          <Upload className="h-4 w-4" />
          {isOpen ? 'Masquer' : 'Importer depuis document (IA)'}
        </button>
      </div>

      {isOpen && (
        <div className="p-4 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-700/50 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Sélectionner un document (PDF ou image)
            </label>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleFileSelect}
              disabled={isUploading}
              className="block w-full text-sm text-slate-700 dark:text-slate-300 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-[#3E4E6F] file:text-white hover:file:bg-[#2E3A5F] file:cursor-pointer disabled:opacity-50"
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Formats acceptés: PDF, JPG, PNG. L&apos;IA extraira automatiquement les caractéristiques techniques et les prix.
            </p>
          </div>

          {file && (
            <div className="flex items-center gap-2 p-3 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-600">
              <FileText className="h-5 w-5 text-slate-500 dark:text-slate-400" />
              <span className="text-sm text-slate-700 dark:text-slate-300 flex-1">{file.name}</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {(file.size / 1024 / 1024).toFixed(2)} MB
              </span>
            </div>
          )}

          {isAnalyzing && (
            <div className="flex items-center gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600 dark:text-blue-400" />
              <span className="text-sm text-blue-800 dark:text-blue-200">
                Analyse du document en cours...
              </span>
            </div>
          )}

          {extractedData && extractedData.confidence && (
            <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
              <p className="text-sm font-medium text-green-800 dark:text-green-200 mb-2">
                Extraction réussie ({Math.round(extractedData.confidence * 100)}% de confiance)
              </p>
              {extractedData.extractedFields && extractedData.extractedFields.length > 0 && (
                <p className="text-xs text-green-700 dark:text-green-300">
                  Champs extraits: {extractedData.extractedFields.join(', ')}
                </p>
              )}
              {extractedData.confidence < 0.7 && (
                <p className="text-xs text-yellow-700 dark:text-yellow-300 mt-2">
                  ⚠️ Confiance faible. Veuillez vérifier les données extraites.
                </p>
              )}
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
              <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
            </div>
          )}

          {file && !isUploading && (
            <button
              type="button"
              onClick={handleImport}
              className="w-full px-4 py-2 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl transition-all duration-300"
            >
              Analyser et créer la version
            </button>
          )}
        </div>
      )}
    </div>
  )
}
