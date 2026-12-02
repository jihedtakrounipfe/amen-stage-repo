import { getCompanyName } from "@/lib/brand"

export type WhatsAppSiteId = "cars" | "shop" | "amen" | "trading"

export type WhatsAppPageKind =
  | "home"
  | "catalog"
  | "product"
  | "vehicle"
  | "category"
  | "contact"
  | "request"
  | "cart"
  | "tarif"
  | "other"

export type WhatsAppChannel = "retail" | "wholesale"

export type WhatsAppMessageInput = {
  site: WhatsAppSiteId
  locale: string
  pathname: string
  /** Libellé court optionnel (marque modèle année). */
  subject?: string | null
  /** ID article / véhicule / produit — prioritaire pour le suivi. */
  itemId?: string | null
  pageKind?: WhatsAppPageKind
  channel?: WhatsAppChannel | null
  /** URL publique complète de la fiche. */
  pageUrl?: string | null
  /** Version sélectionnée (Tritonis). */
  versionLabel?: string | null
}

const SITE_BRAND: Record<WhatsAppSiteId, string> = {
  cars: "Amen Cars",
  shop: "Amen Shop",
  amen: "Amen Global Assistance",
  trading: getCompanyName("trading"),
}

function normalizeLocale(locale: string): "fr" | "en" | "ar" {
  const base = locale.toLowerCase().split("-")[0]
  if (base === "en" || base === "ar") return base
  return "fr"
}

export function normalizeWhatsAppPathname(pathname: string): string {
  const path = pathname.split("?")[0] || "/"
  const stripped = path.replace(/^\/(en|ar)(\/|$)/, "/")
  if (!stripped.startsWith("/")) return `/${stripped}`
  return stripped || "/"
}

export function inferWhatsAppSite(pathname: string): WhatsAppSiteId | null {
  const path = normalizeWhatsAppPathname(pathname)
  if (path.startsWith("/cars")) return "cars"
  if (path.startsWith("/gros")) return "shop"
  if (path.startsWith("/amen")) return "amen"
  if (path.startsWith("/trading")) return "trading"
  return null
}

export function extractItemIdFromPath(site: WhatsAppSiteId, pathname: string): string | undefined {
  const path = normalizeWhatsAppPathname(pathname)
  if (site === "cars") {
    const match = path.match(/^\/cars\/vehicules\/([^/]+)$/)
    return match?.[1]
  }
  if (site === "shop") {
    const match = path.match(/^\/gros\/produits\/([^/]+)$/)
    return match?.[1]
  }
  if (site === "trading") {
    const match = path.match(/^\/trading\/vehicles\/(?!neuf$|occasion$)([^/]+)$/)
    return match?.[1]
  }
  return undefined
}

export function inferWhatsAppPageKind(site: WhatsAppSiteId, pathname: string): WhatsAppPageKind {
  const path = normalizeWhatsAppPathname(pathname)

  if (site === "cars") {
    if (/^\/cars\/vehicules\/[^/]+$/.test(path)) return "vehicle"
    if (path.startsWith("/cars/vehicules")) return "catalog"
    if (path.startsWith("/cars/contact")) return "contact"
    if (path === "/cars" || path === "/cars/") return "home"
    return "other"
  }

  if (site === "shop") {
    if (/^\/gros\/produits\/[^/]+$/.test(path)) return "product"
    if (path.startsWith("/gros/panier")) return "cart"
    if (path.startsWith("/gros/demande")) return "request"
    if (path.startsWith("/gros/contact")) return "contact"
    if (path.startsWith("/gros/detail") || path.startsWith("/gros/categories")) return "catalog"
    if (path === "/gros" || path === "/gros/") return "home"
    return "other"
  }

  if (site === "amen") {
    if (path.startsWith("/amen/contact")) return "contact"
    if (path.startsWith("/amen/tarif")) return "tarif"
    if (path.startsWith("/amen/domaines") || path.startsWith("/amen/veille-legale")) return "catalog"
    if (path === "/amen" || path === "/amen/") return "home"
    return "other"
  }

  if (site === "trading") {
    if (/^\/trading\/vehicles\/(?!neuf$|occasion$)[^/]+$/.test(path)) return "vehicle"
    if (path.includes("/vehicles/neuf") || path.includes("/vehicles/occasion")) return "catalog"
    if (path.startsWith("/trading/contact")) return "contact"
    if (path === "/trading" || path === "/trading/") return "home"
    return "other"
  }

  return "other"
}

function articleInquiryMessage(
  brand: string,
  locale: "fr" | "en" | "ar",
  itemId: string,
  pageUrl: string,
  options?: {
    subject?: string | null
    versionLabel?: string | null
    wholesale?: boolean
  },
): string {
  const subject = options?.subject?.trim()
  const versionLabel = options?.versionLabel?.trim()
  const wholesale = options?.wholesale

  if (locale === "en") {
    const lines = [
      `Hello ${brand},`,
      "",
      wholesale ? "I would like a quote for this item:" : "I would like information about this item:",
      `Ref.: ${itemId}`,
      `Link: ${pageUrl}`,
    ]
    if (versionLabel) lines.push(`Version: ${versionLabel}`)
    if (subject) lines.push(subject)
    return lines.join("\n")
  }

  if (locale === "ar") {
    const lines = [
      `مرحبا ${brand}،`,
      "",
      wholesale ? "أود عرض سعر لهذا المنتج:" : "أود معلومات حول هذا المنتج:",
      `المرجع: ${itemId}`,
      `الرابط: ${pageUrl}`,
    ]
    if (versionLabel) lines.push(`الإصدار: ${versionLabel}`)
    if (subject) lines.push(subject)
    return lines.join("\n")
  }

  const lines = [
    `Bonjour ${brand},`,
    "",
    wholesale ? "Je souhaite un devis pour cet article :" : "Je souhaite des informations sur cet article :",
    `Réf. : ${itemId}`,
    `Lien : ${pageUrl}`,
  ]
  if (versionLabel) lines.push(`Version : ${versionLabel}`)
  if (subject) lines.push(subject)
  return lines.join("\n")
}

export function buildWhatsAppMessage(input: WhatsAppMessageInput): string {
  const locale = normalizeLocale(input.locale)
  const site = input.site
  const brand = SITE_BRAND[site]
  const pageKind = input.pageKind ?? inferWhatsAppPageKind(site, input.pathname)
  const channel = input.channel
  const itemId = input.itemId?.trim() || extractItemIdFromPath(site, input.pathname)
  const pageUrl = input.pageUrl?.trim()

  if (itemId && pageUrl) {
    const wholesale =
      site === "shop" && (channel === "wholesale" || pageKind === "request")
    return articleInquiryMessage(brand, locale, itemId, pageUrl, {
      subject: input.subject,
      versionLabel: input.versionLabel,
      wholesale,
    })
  }

  if (site === "cars") {
    if (pageKind === "catalog") {
      if (locale === "en") return `Hello ${brand}, I am browsing your used car catalogue.\n${pageUrl || ""}`.trim()
      if (locale === "ar") return `مرحبا ${brand}، أتصفح كتالوج السيارات المستعملة.`
      return `Bonjour ${brand}, je consulte votre catalogue de voitures d'occasion.`
    }
    if (pageKind === "contact") {
      if (locale === "en") return `Hello ${brand}, I would like to contact you.`
      if (locale === "ar") return `مرحبا ${brand}، أود التواصل معكم.`
      return `Bonjour ${brand}, je souhaite vous contacter.`
    }
    if (locale === "en") return `Hello ${brand}, I would like information about a used car.`
    if (locale === "ar") return `مرحبا ${brand}، أود معلومات حول سيارة مستعملة.`
    return `Bonjour ${brand}, je souhaite des informations sur une voiture d'occasion.`
  }

  if (site === "shop") {
    if (pageKind === "cart") {
      const cartUrl = pageUrl ? `\nLien : ${pageUrl}` : ""
      if (locale === "en") return `Hello ${brand}, I would like to complete my order.${cartUrl}`
      if (locale === "ar") return `مرحبا ${brand}، أود إتمام طلبي.${cartUrl}`
      return `Bonjour ${brand}, je souhaite finaliser ma commande.${cartUrl}`
    }
    if (pageKind === "request") {
      if (locale === "en") return `Hello ${brand}, I would like a wholesale quote.`
      if (locale === "ar") return `مرحبا ${brand}، أود عرض سعر للشراء بالجملة.`
      return `Bonjour ${brand}, je souhaite un devis pour un achat en gros.`
    }
    if (pageKind === "catalog" || pageKind === "category") {
      if (locale === "en") return `Hello ${brand}, I am browsing your product catalogue.`
      if (locale === "ar") return `مرحبا ${brand}، أتصفح كتالوج المنتجات.`
      return `Bonjour ${brand}, je consulte votre catalogue produits.`
    }
    if (pageKind === "contact") {
      if (locale === "en") return `Hello ${brand}, I would like to contact you.`
      if (locale === "ar") return `مرحبا ${brand}، أود التواصل معكم.`
      return `Bonjour ${brand}, je souhaite vous contacter.`
    }
    if (locale === "en") return `Hello ${brand}, I would like information about your products.`
    if (locale === "ar") return `مرحبا ${brand}، أود معلومات حول منتجاتكم.`
    return `Bonjour ${brand}, je souhaite des informations sur vos produits.`
  }

  if (site === "amen") {
    if (pageKind === "tarif") {
      if (locale === "en") return `Hello ${brand}, I would like information about your rates.`
      if (locale === "ar") return `مرحبا ${brand}، أود معلومات حول أسعاركم.`
      return `Bonjour ${brand}, je souhaite des informations sur vos tarifs.`
    }
    if (pageKind === "catalog") {
      if (locale === "en") return `Hello ${brand}, I would like information about your import and assistance services.`
      if (locale === "ar") return `مرحبا ${brand}، أود معلومات حول خدمات الاستيراد والمساعدة.`
      return `Bonjour ${brand}, je souhaite des informations sur vos services d'import et d'assistance.`
    }
    if (pageKind === "contact") {
      if (locale === "en") return `Hello ${brand}, I would like to contact you.`
      if (locale === "ar") return `مرحبا ${brand}، أود التواصل معكم.`
      return `Bonjour ${brand}, je souhaite vous contacter.`
    }
    if (locale === "en") return `Hello ${brand}, I would like information about automotive sourcing and FCR assistance.`
    if (locale === "ar") return `مرحبا ${brand}، أود معلومات حول التوريد والمساعدة FCR.`
    return `Bonjour ${brand}, je souhaite des informations sur le sourcing et l'assistance automobile.`
  }

  if (site === "trading") {
    if (pageKind === "catalog") {
      const isOccasion = normalizeWhatsAppPathname(input.pathname).includes("/occasion")
      if (locale === "en") {
        return isOccasion
          ? `Hello, I am interested in a used vehicle via ${brand}.`
          : `Hello, I am interested in a new vehicle via ${brand}.`
      }
      if (locale === "ar") {
        return isOccasion
          ? `مرحبا، أنا مهتم بسيارة مستعملة عبر ${brand}.`
          : `مرحبا، أنا مهتم بسيارة جديدة عبر ${brand}.`
      }
      return isOccasion
        ? `Bonjour, je consulte les véhicules d'occasion sur ${brand}.`
        : `Bonjour, je consulte les véhicules neufs sur ${brand}.`
    }
    if (pageKind === "contact") {
      if (locale === "en") return `Hello, I would like to contact ${brand}.`
      if (locale === "ar") return `مرحبا، أود التواصل مع ${brand}.`
      return `Bonjour, je souhaite contacter ${brand}.`
    }
    if (locale === "en") return `Hello, I am interested in a vehicle via ${brand}.`
    if (locale === "ar") return `مرحبا، أنا مهتم بسيارة عبر ${brand}.`
    return `Bonjour, je souhaite des informations sur un véhicule via ${brand}.`
  }

  if (locale === "en") return `Hello, I would like more information.`
  if (locale === "ar") return `مرحبا، أود مزيداً من المعلومات.`
  return `Bonjour, je souhaite obtenir des informations.`
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
}

export function readWhatsAppPageContext(): {
  subject?: string
  itemId?: string
  pageUrl?: string
  versionLabel?: string
  channel?: WhatsAppChannel
  site?: WhatsAppSiteId
} {
  if (typeof document === "undefined") return {}
  const el = document.querySelector("[data-whatsapp-context]")
  if (!el) return {}

  const subject = el.getAttribute("data-whatsapp-subject")?.trim() || undefined
  const itemId = el.getAttribute("data-whatsapp-item-id")?.trim() || undefined
  const pageUrl = el.getAttribute("data-whatsapp-page-url")?.trim() || undefined
  const versionLabel = el.getAttribute("data-whatsapp-version")?.trim() || undefined
  const channelRaw = el.getAttribute("data-whatsapp-channel")
  const channel =
    channelRaw === "retail" || channelRaw === "wholesale" ? channelRaw : undefined
  const siteRaw = el.getAttribute("data-whatsapp-site")
  const site =
    siteRaw === "cars" || siteRaw === "shop" || siteRaw === "amen" || siteRaw === "trading"
      ? siteRaw
      : undefined

  return { subject, itemId, pageUrl, versionLabel, channel, site }
}
