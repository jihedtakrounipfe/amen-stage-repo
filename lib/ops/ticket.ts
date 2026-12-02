/**
 * Facture, BL ou ticket au format imprimante ticket (58 ou 80 mm, commandes ESC/POS).
 * Texte sans accents : les imprimantes portables n'ont pas toutes la bonne page de caractères.
 */

export type TicketData = {
  company: { name: string; taxId?: string; address?: string; city?: string; phone?: string; rc?: string }
  /** FACTURE, BON DE LIVRAISON, TICKET… */
  title: string
  number: string
  date: string
  seller?: string
  van?: string
  customer?: { name: string; taxId?: string | null; address?: string | null; city?: string | null; phone?: string | null } | null
  lines: Array<{ label: string; qty: string; unitHt: number; vatBp: number; totalHt: number; totalTtc: number }>
  vat: Array<{ rateBp: number; base: number; vat: number }>
  ht: number
  vatTotal: number
  timbre: number
  total: number
  withholding?: number
  paid: number
  payments: Array<{ label: string; amount: number; due?: string | null }>
  note?: string | null
  /** Vente gardée hors ligne : numéro définitif donné à la synchronisation. */
  provisional?: boolean
  footer?: string
}

export type TicketLine = { text: string; align?: "left" | "center" | "right"; bold?: boolean; big?: boolean }

/** Texte imprimable : sans accents ni caractères spéciaux. */
export function ascii(value: string | null | undefined) {
  return (value || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’‘]/g, "'")
    .replace(/[“”«»]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/œ/g, "oe")
    .replace(/[^\x20-\x7E]/g, "")
}

/** Montant en dinars, 3 décimales, sans « TND » (12,500). */
export function d3(millimes: number) {
  const sign = millimes < 0 ? "-" : ""
  const abs = Math.abs(Math.round(millimes))
  return `${sign}${String(Math.floor(abs / 1000)).replace(/\B(?=(\d{3})+(?!\d))/g, " ")},${String(abs % 1000).padStart(3, "0")}`
}

function wrap(text: string, width: number) {
  const out: string[] = []
  let line = ""
  for (const word of ascii(text).split(/\s+/).filter(Boolean)) {
    if (!line) line = word
    else if (line.length + 1 + word.length <= width) line += ` ${word}`
    else {
      out.push(line)
      line = word
    }
    while (line.length > width) {
      out.push(line.slice(0, width))
      line = line.slice(width)
    }
  }
  if (line) out.push(line)
  return out
}

/** Libellé à gauche, valeur à droite, sur la largeur du papier. */
export function pair(left: string, right: string, width: number) {
  const r = ascii(right)
  const l = ascii(left).slice(0, Math.max(0, width - r.length - 1))
  return `${l}${" ".repeat(Math.max(1, width - l.length - r.length))}${r}`
}

/** Mise en page du ticket : 32 caractères (58 mm) ou 48 (80 mm). */
export function ticketLines(data: TicketData, width: 32 | 48 = 32): TicketLine[] {
  const rule = "-".repeat(width)
  const out: TicketLine[] = []
  const push = (text: string, style: Omit<TicketLine, "text"> = {}) => out.push({ text, ...style })
  const many = (text: string | null | undefined, style: Omit<TicketLine, "text"> = {}) => {
    if (text) for (const line of wrap(text, style.big ? Math.floor(width / 2) : width)) push(line, style)
  }

  many(data.company.name, { align: "center", bold: true, big: true })
  many([data.company.address, data.company.city].filter(Boolean).join(", "), { align: "center" })
  if (data.company.taxId) push(`MF ${ascii(data.company.taxId)}`, { align: "center" })
  if (data.company.rc) push(`RC ${ascii(data.company.rc)}`, { align: "center" })
  if (data.company.phone) push(`Tel ${ascii(data.company.phone)}`, { align: "center" })
  push(rule)
  many(data.title, { align: "center", bold: true, big: true })
  push(data.provisional ? "PROVISOIRE" : `N ${ascii(data.number)}`, { align: "center", bold: true })
  if (data.provisional) many("Numero attribue a la synchronisation", { align: "center" })
  push(pair("Date", data.date, width))
  if (data.seller) push(pair("Vendeur", data.seller, width))
  if (data.van) push(pair("Voiture", data.van, width))
  if (data.customer) {
    push(rule)
    many(`Client : ${data.customer.name}`, { bold: true })
    if (data.customer.taxId) push(`MF ${ascii(data.customer.taxId)}`)
    many([data.customer.address, data.customer.city].filter(Boolean).join(", "))
    if (data.customer.phone) push(`Tel ${ascii(data.customer.phone)}`)
  }
  push(rule)
  for (const line of data.lines) {
    many(line.label, { bold: true })
    push(pair(`  ${line.qty} x ${d3(line.unitHt)} HT  TVA ${line.vatBp / 100}%`, d3(line.totalHt), width))
  }
  push(rule)
  push(pair("Total HT", d3(data.ht), width))
  for (const row of data.vat) push(pair(`TVA ${row.rateBp / 100}% sur ${d3(row.base)}`, d3(row.vat), width))
  if (data.timbre) push(pair("Timbre fiscal", d3(data.timbre), width))
  push(pair("TOTAL TTC (TND)", d3(data.total), width), { bold: true })
  if (data.withholding) {
    push(pair("Retenue a la source", `-${d3(data.withholding)}`, width))
    push(pair("Net a payer", d3(data.total - data.withholding), width), { bold: true })
  }
  if (data.payments.length) {
    push(rule)
    for (const payment of data.payments) push(pair(payment.due ? `${payment.label} (ech. ${payment.due})` : payment.label, d3(payment.amount), width))
  }
  const rest = Math.max(0, data.total - (data.withholding ?? 0) - data.paid)
  push(pair("Paye", d3(data.paid), width))
  push(pair("Reste a payer", d3(rest), width), { bold: rest > 0 })
  if (data.note) {
    push(rule)
    many(data.note)
  }
  push(rule)
  many(data.footer ?? "Merci de votre confiance", { align: "center" })
  if (data.customer) {
    push("")
    push(pair("Signature client", "Cachet", width))
    push("")
    push("")
  }
  return out
}

/** Commandes ESC/POS : initialisation, alignement, gras, double taille, avance papier et coupe. */
export function escposBytes(lines: TicketLine[]) {
  const bytes: number[] = [0x1b, 0x40] // ESC @ : initialisation
  let align = -1
  let bold = false
  let big = false
  for (const line of lines) {
    const nextAlign = line.align === "center" ? 1 : line.align === "right" ? 2 : 0
    if (nextAlign !== align) bytes.push(0x1b, 0x61, (align = nextAlign))
    if (Boolean(line.bold) !== bold) bytes.push(0x1b, 0x45, (bold = Boolean(line.bold)) ? 1 : 0)
    if (Boolean(line.big) !== big) bytes.push(0x1d, 0x21, (big = Boolean(line.big)) ? 0x11 : 0)
    for (const char of ascii(line.text)) bytes.push(char.charCodeAt(0))
    bytes.push(0x0a)
  }
  bytes.push(0x1b, 0x61, 0, 0x1b, 0x45, 0, 0x1d, 0x21, 0)
  bytes.push(0x1b, 0x64, 4) // avance de 4 lignes
  bytes.push(0x1d, 0x56, 0x42, 0) // coupe (ignorée sans massicot)
  return Uint8Array.from(bytes)
}
