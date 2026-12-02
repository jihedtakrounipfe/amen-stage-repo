"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import {
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  inferWhatsAppSite,
  readWhatsAppPageContext,
  type WhatsAppSiteId,
} from "@/lib/whatsapp-messages"

function resolveLocale(): string {
  if (typeof document === "undefined") return "fr"
  return document.documentElement.lang || "fr"
}

export function useContextualWhatsAppUrl(phone: string, defaultSite: WhatsAppSiteId) {
  const pathname = usePathname()
  const [url, setUrl] = useState(() => {
    const site = inferWhatsAppSite(pathname) ?? defaultSite
    return buildWhatsAppUrl(
      phone,
      buildWhatsAppMessage({
        site,
        locale: "fr",
        pathname,
      }),
    )
  })

  useEffect(() => {
    const ctx = readWhatsAppPageContext()
    const site = ctx.site ?? inferWhatsAppSite(pathname) ?? defaultSite
    const message = buildWhatsAppMessage({
      site,
      locale: resolveLocale(),
      pathname,
      subject: ctx.subject,
      itemId: ctx.itemId,
      channel: ctx.channel,
      pageUrl: ctx.pageUrl ?? (typeof window !== "undefined" ? window.location.href : null),
      versionLabel: ctx.versionLabel,
    })
    setUrl(buildWhatsAppUrl(phone, message))
  }, [pathname, phone, defaultSite])

  return url
}
