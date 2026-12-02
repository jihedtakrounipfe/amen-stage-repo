"use client"

import Link from "next/link"
import { Eye, Edit, Trash2 } from "lucide-react"
import { deleteInvoice } from "@/app/actions/invoice"
import { useRouter } from "next/navigation"
import { useState } from "react"

interface InvoiceActionsProps {
  invoiceId: string
}

export function InvoiceActions({ invoiceId }: InvoiceActionsProps) {
  const router = useRouter()
  const [isDeleting, setIsDeleting] = useState(false)

  async function handleDelete() {
    if (!confirm("ÃŠtes-vous sÃ»r de vouloir supprimer cette facture ? Cette action est irrÃ©versible.")) {
      return
    }

    setIsDeleting(true)
    try {
      const res = await deleteInvoice(invoiceId)
      if (res.success) {
        router.push("/admin/amen/facturation/factures")
        router.refresh()
      } else {
        alert(res.error || "Erreur lors de la suppression")
      }
    } catch (error) {
      console.error("Error deleting invoice:", error)
      alert("Erreur lors de la suppression")
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="flex items-center justify-end gap-3">
      <Link
        href={`/admin/amen/facturation/factures/${invoiceId}`}
        className="text-amen-primary hover:text-amen-primary-dark dark:text-amen-primary-light dark:hover:text-amen-primary transition-colors"
        title="Voir"
      >
        <Eye className="h-5 w-5" />
      </Link>
      <Link
        href={`/admin/amen/facturation/factures/${invoiceId}/edit`}
        className="text-amen-primary hover:text-amen-primary-dark dark:text-amen-primary-light dark:hover:text-amen-primary transition-colors"
        title="Ã‰diter"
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
