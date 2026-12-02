"use client"

import { convertQuoteToInvoice } from "@/app/actions/quote"
import { useRouter } from "next/navigation"
import { useState } from "react"

export function ConvertToInvoiceButton({ quoteId }: { quoteId: string }) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  async function handleConvert() {
    setIsLoading(true)
    try {
      const res = await convertQuoteToInvoice(quoteId)
      if (res.success) {
        router.push(`/admin/trading/facturation/factures/${(res as any).invoice.id}`)
        router.refresh()
      } else {
        alert(res.error || "Erreur lors de la conversion")
      }
    } catch (error) {
      console.error("Error converting quote to invoice:", error)
      alert("Erreur lors de la conversion")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleConvert}
      disabled={isLoading}
      className="px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-green-400 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg"
    >
      {isLoading ? "Conversion..." : "Convertir en facture"}
    </button>
  )
}
