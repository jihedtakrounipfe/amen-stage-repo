"use client"

import { useState } from "react"
import { Trash2 } from "lucide-react"
import { deleteUserAction } from "@/app/actions/rbac"
import { BusinessUnit } from "@prisma/client"
import { useRouter } from "next/navigation"

interface DeleteClientButtonProps {
  clientId: string
  clientName: string
}

export function DeleteClientButton({ clientId, clientName }: DeleteClientButtonProps) {
  const [isDeleting, setIsDeleting] = useState(false)
  const router = useRouter()

  const handleDelete = async () => {
    if (!confirm(`Êtes-vous sûr de vouloir supprimer le client "${clientName}" ? Cette action est irréversible.`)) {
      return
    }

    setIsDeleting(true)
    try {
      await deleteUserAction({
        businessUnit: BusinessUnit.TRADING,
        userId: clientId,
      })
      router.refresh()
    } catch (error) {
      console.error("Erreur lors de la suppression:", error)
      alert("Erreur lors de la suppression du client")
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <button
      onClick={handleDelete}
      disabled={isDeleting}
      className="inline-flex items-center justify-center p-2 text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
      title="Supprimer le client"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  )
}
