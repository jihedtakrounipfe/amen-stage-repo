"use client"

import { convertQuoteToProforma } from "@/app/actions/quote"
import { useRouter } from "next/navigation"
import { useState } from "react"

export function ConvertToProformaButton({ quoteId }: { quoteId: string }) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  async function handleConvert() {
    setIsLoading(true)
    try {
      const res = await convertQuoteToProforma(quoteId)
      if (res.success) {
        router.push(`/admin/trading/facturation/proforma/${(res as any).proforma.id}`)
        router.refresh()
      } else {
        alert(res.error || "Erreur lors de la conversion")
      }
    } catch (error) {
      console.error("Error converting quote to proforma:", error)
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
      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg"
    >
      {isLoading ? "Conversion..." : "Convertir en proforma"}
    </button>
  )
}
