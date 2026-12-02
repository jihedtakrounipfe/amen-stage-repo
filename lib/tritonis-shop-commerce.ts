export function shippingFeeFor(country: string, subtotal: number) {
  const dest = (country || "Canada").trim().toLowerCase()
  if (dest === "canada" || dest === "ca") {
    return subtotal >= 150 ? 0 : 14.99
  }
  return subtotal >= 250 ? 29.99 : 49.99
}

export function nextOrderNumber() {
  const year = new Date().getFullYear()
  const rand = Math.floor(1000 + Math.random() * 9000)
  return `TS-${year}-${rand}`
}

export function nextTrackingNumber() {
  const rand = Math.random().toString(36).slice(2, 10).toUpperCase()
  return `TRK-${rand}`
}

export function formatShopMoney(price: number, currency: string, locale = "fr") {
  try {
    return new Intl.NumberFormat(locale === "ar" ? "ar-TN" : locale === "en" ? "en-CA" : "fr-CA", {
      style: "currency",
      currency: currency || "CAD",
      currencyDisplay: "narrowSymbol",
      maximumFractionDigits: 2,
    }).format(price)
  } catch {
    return `${price} ${currency}`
  }
}

export const ORDER_STATUS_LABEL: Record<string, string> = {
  PENDING: "En attente",
  CONFIRMED: "Confirmée",
  PROCESSING: "Préparation",
  SHIPPED: "Expédiée",
  IN_TRANSIT: "En transit",
  DELIVERED: "Livrée",
  CANCELLED: "Annulée",
}

export const PAYMENT_LABEL = {
  COD: "Paiement à la livraison",
  TRANSFER: "Paiement sécurisé",
} as const
