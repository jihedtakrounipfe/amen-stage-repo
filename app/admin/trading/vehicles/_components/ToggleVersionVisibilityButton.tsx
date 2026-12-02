'use client'

import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { setVehicleVersionActive } from '@/app/actions/vehicle-version'
import { useRouter } from 'next/navigation'

interface ToggleVersionVisibilityButtonProps {
  versionId: string
  isActive: boolean
  versionName: string
}

export function ToggleVersionVisibilityButton({
  versionId,
  isActive,
  versionName,
}: ToggleVersionVisibilityButtonProps) {
  const [pending, setPending] = useState(false)
  const router = useRouter()

  const handleToggle = async () => {
    setPending(true)
    const result = await setVehicleVersionActive(versionId, !isActive)
    setPending(false)

    if (result.success) {
      router.refresh()
    } else {
      alert(result.error || 'Erreur lors du changement de visibilité')
    }
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={pending}
      className={`p-2 transition-colors disabled:opacity-50 ${
        isActive
          ? 'text-slate-600 hover:text-amber-600 dark:text-slate-400 dark:hover:text-amber-400'
          : 'text-amber-600 hover:text-green-600 dark:text-amber-400 dark:hover:text-green-400'
      }`}
      title={
        isActive
          ? `Masquer ${versionName} du site (sans supprimer)`
          : `Réafficher ${versionName} sur le site`
      }
    >
      {isActive ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </button>
  )
}
