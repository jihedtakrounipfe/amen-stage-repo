"use client"

import { MessageCircle, Phone } from "lucide-react"
import { AMEN_PHONE_DISPLAY, AMEN_PHONE_TEL, AMEN_WHATSAPP } from "@/lib/amen-contact"
import { buildWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp-messages"

export function CarsSellerContact({
  vehicleId,
  pageUrl,
  title,
  sold,
  whatsappLabel,
  contactLabel,
  soldHint,
  locale = "fr",
}: {
  vehicleId: string
  pageUrl: string
  title: string
  sold: boolean
  whatsappLabel: string
  contactLabel: string
  soldHint: string
  locale?: string
}) {
  const wa = buildWhatsAppUrl(
    AMEN_WHATSAPP,
    buildWhatsAppMessage({
      site: "cars",
      locale,
      pathname: `/cars/vehicules/${vehicleId}`,
      pageKind: "vehicle",
      itemId: vehicleId,
      pageUrl,
      subject: title,
    }),
  )

  if (sold) {
    return <div className="border border-amen-gray-dark bg-white p-5 text-sm cars-muted dark:bg-[#111]">{soldHint}</div>
  }

  return (
    <div className="border border-amen-gray-dark bg-white p-5 dark:bg-[#111]">
      <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-amen-text-soft">{contactLabel}</p>
      <p className="mt-2 font-serif text-2xl font-medium">Amen Cars</p>
      <a
        href={`tel:${AMEN_PHONE_TEL}`}
        className="mt-5 flex items-center gap-3 border-t border-amen-gray-dark pt-4 transition hover:text-[#E31B23]"
      >
        <Phone className="h-4 w-4 shrink-0 text-[#E31B23]" />
        <span className="font-serif text-xl leading-none">{AMEN_PHONE_DISPLAY}</span>
      </a>
      <a
        href={wa}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 border border-amen-gray-dark text-[11px] font-semibold uppercase tracking-[0.18em] transition hover:border-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white dark:hover:border-white"
      >
        <MessageCircle className="h-4 w-4" />
        {whatsappLabel}
      </a>
    </div>
  )
}
