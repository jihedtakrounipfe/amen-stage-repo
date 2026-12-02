"use client"

import Link from "next/link"
import { Eye, Edit, Trash2 } from "lucide-react"
import { deleteUserAction } from "@/app/actions/rbac"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { BusinessUnit } from "@prisma/client"

interface UserActionsProps {
  userId: string
  businessUnit?: BusinessUnit
}

export function UserActions({ userId, businessUnit = BusinessUnit.TRADING }: UserActionsProps) {
  const router = useRouter()
  const [isDeleting, setIsDeleting] = useState(false)

  async function handleDelete() {
    if (!confirm("Êtes-vous sûr de vouloir supprimer cet utilisateur ? Cette action est irréversible.")) {
      return
    }

    setIsDeleting(true)
    try {
      const res = await deleteUserAction({ businessUnit, userId })
      if (res.success) {
        router.push("/admin/trading/users")
        router.refresh()
      } else {
        alert("Erreur lors de la suppression")
      }
    } catch (error) {
      console.error("Error deleting user:", error)
      alert("Erreur lors de la suppression")
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="flex items-center justify-end gap-3">
      <Link
        href={`/admin/trading/users/${userId}`}
        className="text-[#3E4E6F] hover:text-[#2E3A5F] dark:text-[#5A6A8F] dark:hover:text-[#3E4E6F] transition-colors"
        title="Voir"
      >
        <Eye className="h-5 w-5" />
      </Link>
      <Link
        href={`/admin/trading/users/${userId}`}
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
