"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

interface DeleteInvoiceButtonProps {
  deleteAction: () => Promise<{ success?: boolean; error?: string }>
}

export function DeleteInvoiceButton({ deleteAction }: DeleteInvoiceButtonProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  async function handleDelete(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault()
    
    if (!confirm("Êtes-vous sûr de vouloir supprimer cette facture ? Cette action est irréversible.")) {
      return
    }

    setIsLoading(true)
    try {
      const res = await deleteAction()
      if (res.success) {
        router.push("/admin/trading/facturation/factures")
        router.refresh()
      } else {
        alert(res.error || "Erreur lors de la suppression")
      }
    } catch (error) {
      console.error("Error deleting invoice:", error)
      alert("Erreur lors de la suppression")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleDelete}
      disabled={isLoading}
      className="px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-red-400 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg"
    >
      {isLoading ? "Suppression..." : "Supprimer"}
    </button>
  )
}
