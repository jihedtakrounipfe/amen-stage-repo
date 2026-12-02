"use client"

import { MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { TRADING_WHATSAPP } from "@/lib/trading-contact"
import { useContextualWhatsAppUrl } from "@/hooks/use-contextual-whatsapp-url"

export function WhatsAppButton() {
  const whatsappUrl = useContextualWhatsAppUrl(TRADING_WHATSAPP, "trading")

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-8 right-8 z-50"
    >
      <Button
        size="icon"
        className="h-16 w-16 rounded-full bg-[#25D366] hover:bg-[#20BA5A] shadow-lg"
        aria-label="WhatsApp"
      >
        <MessageCircle className="h-8 w-8 text-white" />
      </Button>
    </a>
  )
}
