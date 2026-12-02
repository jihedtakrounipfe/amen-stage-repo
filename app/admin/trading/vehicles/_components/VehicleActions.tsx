"use client"

import Link from "next/link"
import { Eye, Edit, Trash2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"

interface VehicleActionsProps {
  vehicleId: string
}

export function VehicleActions({ vehicleId }: VehicleActionsProps) {
  const router = useRouter()
  const [isDeleting, setIsDeleting] = useState(false)

  async function handleDelete() {
    if (!confirm("Êtes-vous sûr de vouloir supprimer ce véhicule ? Cette action est irréversible.")) {
      return
    }

    setIsDeleting(true)
    try {
      // TODO: Implémenter l'action de suppression de véhicule
      // const res = await deleteVehicle(vehicleId)
      // if (res.success) {
      //   router.push("/admin/trading/vehicles")
      //   router.refresh()
      // } else {
      //   alert(res.error || "Erreur lors de la suppression")
      // }
      alert("La suppression de véhicule n'est pas encore implémentée")
    } catch (error) {
      console.error("Error deleting vehicle:", error)
      alert("Erreur lors de la suppression")
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="flex items-center justify-end gap-3">
      <Link
        href={`/admin/trading/vehicles/${vehicleId}`}
        className="text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F] dark:hover:text-[#3E4E6F] transition-colors"
        title="Voir"
      >
        <Eye className="h-5 w-5" />
      </Link>
      <Link
        href={`/admin/trading/vehicles/${vehicleId}`}
        className="text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F] dark:hover:text-[#3E4E6F] transition-colors"
        title="Éditer"
      >
        <Edit className="h-5 w-5" />
      </Link>
      <button
        onClick={handleDelete}
        disabled={isDeleting}
        className="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        title="Supprimer"
      >
        <Trash2 className="h-5 w-5" />
      </button>
    </div>
  )
}
