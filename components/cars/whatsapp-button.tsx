"use client"

import { MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AMEN_WHATSAPP } from "@/lib/amen-contact"
import { useContextualWhatsAppUrl } from "@/hooks/use-contextual-whatsapp-url"

export function CarsWhatsAppButton() {
  const whatsappUrl = useContextualWhatsAppUrl(AMEN_WHATSAPP, "cars")

  return (
    <Button
      asChild
      size="icon"
      className="fixed bottom-24 right-4 z-50 h-14 w-14 rounded-full bg-[#25D366] shadow-lg hover:bg-[#20BA5A] lg:bottom-8 lg:right-8"
    >
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Contacter Amen Cars sur WhatsApp"
      >
        <MessageCircle className="h-7 w-7 text-white" aria-hidden />
      </a>
    </Button>
  )
}
