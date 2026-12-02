'use client'

import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { deleteVehicleVersion } from '@/app/actions/vehicle-version'
import { useRouter } from 'next/navigation'

interface DeleteVersionButtonProps {
  versionId: string
  versionName: string
}

export function DeleteVersionButton({ versionId, versionName }: DeleteVersionButtonProps) {
  const [isDeleting, setIsDeleting] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const router = useRouter()

  const handleDelete = async () => {
    setIsDeleting(true)
    const result = await deleteVehicleVersion(versionId)
    setIsDeleting(false)
    setShowConfirm(false)

    if (result.success) {
      router.refresh()
    } else {
      alert(result.error || 'Erreur lors de la suppression')
    }
  }

  if (showConfirm) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-xs text-slate-600 dark:text-slate-400">
          Confirmer?
        </span>
        <button
          onClick={handleDelete}
          disabled={isDeleting}
          className="px-2 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600 disabled:opacity-50"
        >
          {isDeleting ? '...' : 'Oui'}
        </button>
        <button
          onClick={() => setShowConfirm(false)}
          className="px-2 py-1 text-xs bg-slate-300 dark:bg-slate-600 text-slate-700 dark:text-slate-300 rounded hover:bg-slate-400 dark:hover:bg-slate-500"
        >
          Non
        </button>
      </div>
    )
  }

  return (
    <button
      onClick={() => setShowConfirm(true)}
      className="p-2 text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
      title={`Supprimer ${versionName}`}
    >
      <Trash2 className="h-4 w-4" />
    </button>
  )
}
