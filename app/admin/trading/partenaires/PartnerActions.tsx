"use client"

import Link from "next/link"
import { Eye, Edit, Trash2 } from "lucide-react"
import { deletePartner } from "@/app/actions/partner"
import { useRouter } from "next/navigation"
import { useState } from "react"

interface PartnerActionsProps {
  partnerId: string
}

export function PartnerActions({ partnerId }: PartnerActionsProps) {
  const router = useRouter()
  const [isDeleting, setIsDeleting] = useState(false)

  async function handleDelete() {
    if (!confirm("Êtes-vous sûr de vouloir supprimer ce partenaire ? Cette action est irréversible.")) {
      return
    }

    setIsDeleting(true)
    try {
      const res = await deletePartner(partnerId)
      if (res.success) {
        router.push("/admin/trading/partenaires")
        router.refresh()
      } else {
        alert(res.error || "Erreur lors de la suppression")
      }
    } catch (error) {
      console.error("Error deleting partner:", error)
      alert("Erreur lors de la suppression")
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="flex items-center justify-end gap-3">
      <Link
        href={`/admin/trading/partenaires/${partnerId}`}
        className="text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F] dark:hover:text-[#3E4E6F] transition-colors"
        title="Voir"
      >
        <Eye className="h-5 w-5" />
      </Link>
      <Link
        href={`/admin/trading/partenaires/${partnerId}`}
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
