"use client"

import { MessageCircle } from "lucide-react"
import { AMEN_WHATSAPP } from "@/lib/amen-contact"
import { useContextualWhatsAppUrl } from "@/hooks/use-contextual-whatsapp-url"

export function ShopWhatsAppButton() {
  const whatsappUrl = useContextualWhatsAppUrl(AMEN_WHATSAPP, "shop")

  return (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Contacter Amen Shop sur WhatsApp"
      className="fixed bottom-6 right-4 z-50 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] shadow-lg transition hover:bg-[#20BA5A] lg:bottom-8 lg:right-8"
    >
      <MessageCircle className="h-7 w-7 text-white" aria-hidden />
    </a>
  )
}
