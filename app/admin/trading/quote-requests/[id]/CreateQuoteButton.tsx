'use client'

import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { FileText } from "lucide-react"

interface CreateQuoteButtonProps {
  requestId: string
  request: any
}

export function CreateQuoteButton({ requestId, request }: CreateQuoteButtonProps) {
  const router = useRouter()

  const handleCreateQuote = () => {
    // Rediriger vers la création de devis avec les données pré-remplies
    const params = new URLSearchParams({
      quoteRequestId: requestId,
      clientEmail: request.email,
      clientName: request.name,
      ...(request.vehicleId && { vehicleId: request.vehicleId }),
      ...(request.destinationCountry && { destinationCountry: request.destinationCountry }),
    })
    router.push(`/admin/trading/facturation/devis/new?${params.toString()}`)
  }

  return (
    <Button onClick={handleCreateQuote} className="gap-2">
      <FileText className="h-4 w-4" />
      Créer devis
    </Button>
  )
}
