'use client'

import { useState } from 'react'
import { Copy } from 'lucide-react'
import { duplicateVehicleVersion } from '@/app/actions/vehicle-version'
import { useRouter } from 'next/navigation'

interface DuplicateVersionButtonProps {
  versionId: string
  versionName: string
  brand: string
  model: string
  year: number | null
}

export function DuplicateVersionButton({ 
  versionId, 
  versionName,
  brand,
  model,
  year 
}: DuplicateVersionButtonProps) {
  const [isDuplicating, setIsDuplicating] = useState(false)
  const [showDialog, setShowDialog] = useState(false)
  const [newVersionName, setNewVersionName] = useState(`${versionName} (copie)`)
  const router = useRouter()

  const handleDuplicate = async () => {
    if (!newVersionName.trim()) {
      alert('Veuillez entrer un nom pour la nouvelle version')
      return
    }

    setIsDuplicating(true)
    const result = await duplicateVehicleVersion(versionId, newVersionName.trim())
    setIsDuplicating(false)

    if (result.success) {
      router.push(`/admin/trading/vehicles/versions/${result.data.id}`)
      router.refresh()
    } else {
      alert(result.error || 'Erreur lors de la duplication')
      if (result.error?.includes('existe déjà')) {
        setShowDialog(false)
      }
    }
  }

  if (showDialog) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl p-6 w-full max-w-md mx-4">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Dupliquer la version
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
            La version <strong>{versionName}</strong> de {brand} {model} {year ? `(${year})` : ''} sera dupliquée avec toutes ses caractéristiques techniques et prix.
          </p>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Nom de la nouvelle version <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={newVersionName}
                onChange={(e) => setNewVersionName(e.target.value)}
                placeholder="Ex: Premium, Sport..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-4 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#3E4E6F] dark:focus:border-[#5A6A8F] focus:ring-2 focus:ring-[rgba(62,78,111,0.2)] dark:focus:ring-[rgba(62,78,111,0.2)] transition-all outline-none"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleDuplicate()
                  } else if (e.key === 'Escape') {
                    setShowDialog(false)
                  }
                }}
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowDialog(false)
                  setNewVersionName(`${versionName} (copie)`)
                }}
                className="px-4 py-2 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 text-sm font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                disabled={isDuplicating}
              >
                Annuler
              </button>
              <button
                onClick={handleDuplicate}
                disabled={isDuplicating || !newVersionName.trim()}
                className="px-4 py-2 bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] hover:from-[#2E3A5F] hover:via-[#3E4E6F] hover:to-[#2E3A5F] text-white text-sm font-semibold rounded-lg shadow-lg shadow-[rgba(62,78,111,0.25)] hover:shadow-xl transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isDuplicating ? 'Duplication...' : 'Dupliquer'}
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <button
      onClick={() => setShowDialog(true)}
      className="p-2 text-slate-600 dark:text-slate-400 hover:text-[#3E4E6F] dark:hover:text-[#5A6A8F] transition-colors"
      title={`Dupliquer ${versionName}`}
    >
      <Copy className="h-4 w-4" />
    </button>
  )
}
