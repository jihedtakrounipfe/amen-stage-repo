import { fold } from "@/lib/ops/tunisia"

/** Ce qu'on lit sur une facture fournisseur (photo ou PDF). Montants en dinars, tels qu'imprimés. */
export type InvoiceScanLine = {
  designation: string
  reference: string
  barcode: string
  qty: number
  /** CARTON, PIECE ou vide si la facture ne le dit pas */
  unit: string
  unitPriceHt: number
  discountPercent: number
  vatRate: number
  lineTotalHt: number
  /** Pièces par carton / colis si la facture le dit (0 sinon). */
  piecesParCarton: number
}

export type InvoiceScan = {
  supplierName: string
  supplierTaxId: string
  invoiceNumber: string
  invoiceDate: string
  currency: string
  lines: InvoiceScanLine[]
  totalHt: number
  totalVat: number
  stamp: number
  totalTtc: number
  notes: string
}

const LINE_FIELDS = {
  designation: { type: "string", description: "désignation de l'article, telle qu'écrite" },
  reference: { type: "string", description: "référence ou code article du fournisseur, vide si absent" },
  barcode: { type: "string", description: "code-barres (EAN, 8 à 14 chiffres) s'il est imprimé, sinon vide" },
  qty: { type: "number", description: "quantité facturée" },
  unit: { type: "string", enum: ["CARTON", "PIECE", ""], description: "CARTON si la quantité est en cartons / colis / fardeaux, PIECE si en pièces / unités, vide si non précisé" },
  unitPriceHt: { type: "number", description: "prix unitaire HT en dinars (3 décimales), avant remise" },
  discountPercent: { type: "number", description: "remise de la ligne en %, 0 si aucune" },
  vatRate: { type: "number", description: "taux de TVA de la ligne en % (19, 13, 7 ou 0)" },
  lineTotalHt: { type: "number", description: "montant HT de la ligne, après remise" },
  piecesParCarton: { type: "number", description: "nombre de pièces (unités) par carton, colis, fardeau ou pack si la facture ou la désignation le dit (ex. « CRT 24x90g » → 24, « pack 6x1,5L » → 6), sinon 0" },
}

export const INVOICE_SCHEMA = {
  type: "object",
  properties: {
    supplierName: { type: "string", description: "raison sociale du fournisseur (l'émetteur de la facture, pas le client)" },
    supplierTaxId: { type: "string", description: "matricule fiscal du fournisseur, ex. 1234567/A/A/M/000" },
    invoiceNumber: { type: "string", description: "numéro de la facture" },
    invoiceDate: { type: "string", description: "date de la facture au format JJ/MM/AAAA" },
    currency: { type: "string", description: "devise (TND si dinars)" },
    lines: {
      type: "array",
      items: { type: "object", properties: LINE_FIELDS, required: Object.keys(LINE_FIELDS), additionalProperties: false },
    },
    totalHt: { type: "number", description: "total HT net de la facture" },
    totalVat: { type: "number", description: "total TVA" },
    stamp: { type: "number", description: "droit de timbre (souvent 1,000), 0 si absent" },
    totalTtc: { type: "number", description: "net à payer TTC" },
    notes: { type: "string", description: "remarque courte : ligne illisible, doute sur un chiffre, facture incomplète" },
  },
  required: ["supplierName", "supplierTaxId", "invoiceNumber", "invoiceDate", "currency", "lines", "totalHt", "totalVat", "stamp", "totalTtc", "notes"],
  additionalProperties: false,
}

export const INVOICE_PROMPT = `Tu lis une facture d'achat tunisienne (photo ou PDF) reçue d'un fournisseur, pour pré-remplir sa saisie.

Règles :
- Recopie seulement ce qui est écrit. Ce qui est absent ou illisible reste vide (texte) ou 0 (nombre) : n'invente rien.
- Le fournisseur est l'émetteur (en-tête, cachet), pas l'acheteur.
- Montants en dinars avec 3 décimales : « 1.250,500 » ou « 1 250,500 » = 1250.5 ; la virgule est le séparateur décimal.
- Une ligne par article facturé, dans l'ordre de la facture. Ignore les lignes de sous-total, de report et de transport.
- Si la facture indique le nombre de pièces par carton, garde la quantité facturée telle quelle et précise l'unité.
- Texte arabe : désignations recopiées telles quelles si elles ne sont pas en français.`

const num = (value: unknown) => {
  const parsed = typeof value === "number" ? value : Number(String(value ?? "").replace(/\s/g, "").replace(",", "."))
  return Number.isFinite(parsed) ? parsed : 0
}
const txt = (value: unknown, max = 191) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max)

export function cleanInvoice(raw: Record<string, unknown>): InvoiceScan {
  const lines = Array.isArray(raw.lines) ? (raw.lines as Array<Record<string, unknown>>) : []
  return {
    supplierName: txt(raw.supplierName, 120),
    supplierTaxId: txt(raw.supplierTaxId, 40).toUpperCase(),
    invoiceNumber: txt(raw.invoiceNumber, 60),
    invoiceDate: txt(raw.invoiceDate, 10),
    currency: txt(raw.currency, 3).toUpperCase() || "TND",
    lines: lines.slice(0, 30).map((line) => ({
      designation: txt(line.designation, 160),
      reference: txt(line.reference, 60),
      barcode: txt(line.barcode, 20).replace(/\D/g, ""),
      qty: Math.max(0, num(line.qty)),
      unit: ["CARTON", "PIECE"].includes(txt(line.unit)) ? txt(line.unit) : "",
      unitPriceHt: Math.max(0, num(line.unitPriceHt)),
      discountPercent: Math.min(100, Math.max(0, num(line.discountPercent))),
      vatRate: num(line.vatRate),
      lineTotalHt: Math.max(0, num(line.lineTotalHt)),
      piecesParCarton: Math.min(500, Math.max(0, Math.round(num(line.piecesParCarton)))),
    })).filter((line) => line.designation || line.qty),
    totalHt: num(raw.totalHt),
    totalVat: num(raw.totalVat),
    stamp: num(raw.stamp),
    totalTtc: num(raw.totalTtc),
    notes: txt(raw.notes, 300),
  }
}

const VAT_BP = [1900, 1300, 700, 0]

/** Taux lu (19, « 19 % », 0.19) → points de base parmi les taux tunisiens ; null si non reconnu. */
export function vatBpOf(rate: number) {
  const percent = rate > 0 && rate < 1 ? rate * 100 : rate
  const bp = Math.round(percent * 100)
  return VAT_BP.includes(bp) ? bp : null
}

/** Prix unitaire HT net de remise, en millimes ; à défaut, d'après le total de ligne. */
export function netUnitMillimes(line: Pick<InvoiceScanLine, "qty" | "unitPriceHt" | "discountPercent" | "lineTotalHt">) {
  if (line.unitPriceHt > 0) return Math.round(line.unitPriceHt * (1 - line.discountPercent / 100) * 1000)
  if (line.qty > 0 && line.lineTotalHt > 0) return Math.round((line.lineTotalHt / line.qty) * 1000)
  return 0
}

const words = (value: string) => new Set(fold(value).replace(/[^a-z0-9 ]/g, " ").split(" ").filter((word) => word.length > 1))

/** Ressemblance de deux désignations (mots communs / mots du plus court), de 0 à 1. */
export function nameScore(a: string, b: string) {
  const left = words(a)
  const right = words(b)
  if (!left.size || !right.size) return 0
  let common = 0
  for (const word of left) if (right.has(word)) common += 1
  return common / Math.min(left.size, right.size)
}

const taxKey = (value: string | null | undefined) => (value || "").replace(/[^0-9A-Za-z]/g, "").slice(0, 8).toUpperCase()

type SupplierLite = { id: string; name: string; taxId: string | null }
type ProductLite = { id: string; name: string; sku: string; barcode: string | null; unitBarcode: string | null; unitsPerCarton: number; vatBp: number }

export function matchSupplier(scan: Pick<InvoiceScan, "supplierName" | "supplierTaxId">, suppliers: SupplierLite[]) {
  const key = taxKey(scan.supplierTaxId)
  if (key.length >= 7) {
    const byTax = suppliers.find((supplier) => taxKey(supplier.taxId) === key)
    if (byTax) return byTax
  }
  let best: SupplierLite | null = null
  let bestScore = 0
  for (const supplier of suppliers) {
    const score = nameScore(scan.supplierName, supplier.name)
    if (score > bestScore) {
      best = supplier
      bestScore = score
    }
  }
  return bestScore >= 0.6 ? best : null
}

/** Article du catalogue correspondant à la ligne : code-barres, puis référence, puis désignation. */
export function matchProduct(line: Pick<InvoiceScanLine, "designation" | "reference" | "barcode">, products: ProductLite[]) {
  if (line.barcode) {
    const carton = products.find((product) => product.barcode === line.barcode)
    if (carton) return { product: carton, byUnitBarcode: false, sure: true }
    const piece = products.find((product) => product.unitBarcode === line.barcode)
    if (piece) return { product: piece, byUnitBarcode: true, sure: true }
  }
  if (line.reference) {
    const ref = fold(line.reference).replace(/\s/g, "")
    const bySku = products.find((product) => fold(product.sku).replace(/\s/g, "") === ref)
    if (bySku) return { product: bySku, byUnitBarcode: false, sure: true }
  }
  let best: ProductLite | null = null
  let bestScore = 0
  for (const product of products) {
    const score = nameScore(line.designation, product.name)
    if (score > bestScore) {
      best = product
      bestScore = score
    }
  }
  return best && bestScore >= 0.6 ? { product: best, byUnitBarcode: false, sure: bestScore >= 0.99 } : null
}

/**
 * Pièces par carton déduites de la désignation : « 24X90G », « CRT 24 », « PACK 6 », « (12) », « 12 PCS », « colis de 12 »…
 * 0 si rien de sûr (les poids et volumes seuls, « 90G » ou « 1,5L », ne comptent pas).
 */
export function guessPerCarton(designation: string) {
  const text = fold(designation).toUpperCase()
  const patterns = [
    /\b(?:CRT|CARTON|CTN|COLIS|PACK|PK|FARDEAU|FRD|BTE|BOITE|DISPLAY|PRESENTOIR)\s*(?:DE\s*)?[:X*]?\s*(\d{1,3})\b/,
    /\b(\d{1,3})\s*[X*]\s*\d/,
    /\b(\d{1,3})\s*(?:PCS|PIECES?|UNITES?|U|SACHETS?|BOUTEILLES?|BTL|PC)\b/,
    /\((\d{1,3})\)/,
    /\b[X*]\s*(\d{1,3})\b(?!\s*(?:G|GR|KG|ML|CL|L|M)\b)/,
  ]
  for (const pattern of patterns) {
    const found = pattern.exec(text)
    const value = found ? Number(found[1]) : 0
    if (value >= 2 && value <= 500) return value
  }
  return 0
}

const NON_FOOD = ["SAVON", "LESSIVE", "JAVEL", "DETERGENT", "SHAMPO", "DENTIFRICE", "COUCHE", "MOUCHOIR", "PAPIER", "LINGETTE", "DEODORANT", "GEL DOUCHE", "VAISSELLE", "NETTOYANT", "ADOUCISSANT", "INSECTICIDE", "SERVIETTE", "RASOIR", "PARFUM", "CREME", "LAIT CORPOREL", "EPONGE", "SAC POUBELLE", "ALUMINIUM", "FILM", "BOUGIE", "DESODORISANT", "HYGIENIQUE", "SOFTLAN", "DURU", "ARKO", "EVYAP", "DALAN"]

/** Activité devinée : entretien / hygiène (gros autres produits) ou alimentaire. */
export function guessActivity(designation: string) {
  const text = fold(designation).toUpperCase()
  return NON_FOOD.some((word) => text.includes(word)) ? "GROS_AUTRES" : "GROS"
}

/** Nom d'article propre à partir de la désignation du fournisseur (majuscules adoucies, espaces nets). */
export function cleanProductName(designation: string) {
  const compact = designation.replace(/\s+/g, " ").trim()
  if (compact !== compact.toUpperCase()) return compact
  return compact
    .toLowerCase()
    .replace(/(^|[\s(/-])([a-zà-ÿ])/g, (_, before: string, letter: string) => before + letter.toUpperCase())
    .replace(/\b(\d+)\s*X\s*(\d)/gi, "$1x$2")
}

export type PrefillLine = {
  productId: string
  designation: string
  /** Code de l'article chez le fournisseur (vide si la facture n'en a pas). */
  reference: string
  /** Clé de correspondance fournisseur → article (code, sinon libellé normalisé). */
  supplierKey: string
  qty: string
  /** Prix unitaire HT avant remise, 3 décimales. */
  unit: string
  /** Remise de la ligne en %. */
  discount: string
  vatBp: number
  pack: "CARTON" | "UNIT"
  /** false : article proposé d'après la désignation, à vérifier */
  sure: boolean
  /** Pièces par carton lues sur la facture ou déduites de la désignation (0 si inconnu). */
  per: number
}

/** Clé de correspondance : le code du fournisseur s'il existe, sinon son libellé normalisé. */
export function supplierKeyOf(line: { reference?: string | null; designation?: string | null }) {
  const ref = (line.reference || "").trim()
  if (ref) return `ref:${fold(ref).replace(/\s+/g, "")}`.slice(0, 191)
  const label = fold(line.designation || "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim()
  return label ? `lib:${label}`.slice(0, 191) : ""
}

/** Lignes prêtes pour l'écran d'achat (prix avec 3 décimales). `known` : correspondances apprises chez ce fournisseur. */
export function prefillLines(scan: InvoiceScan, products: ProductLite[], known: Map<string, string> = new Map()): PrefillLine[] {
  return scan.lines.map((line) => {
    const key = supplierKeyOf(line)
    const learned = key ? products.find((product) => product.id === known.get(key)) : undefined
    const match = learned ? { product: learned, byUnitBarcode: false, sure: true } : matchProduct(line, products)
    const product = match?.product
    const per = Math.max(1, product?.unitsPerCarton ?? 1)
    const pack: "CARTON" | "UNIT" = per > 1 && (line.unit === "PIECE" || match?.byUnitBarcode) ? "UNIT" : "CARTON"
    // Prix avant remise et remise à part ; sans prix unitaire lisible, le total de ligne donne le prix net.
    const gross = line.unitPriceHt > 0 ? Math.round(line.unitPriceHt * 1000) : netUnitMillimes(line)
    const discount = line.unitPriceHt > 0 ? line.discountPercent : 0
    return {
      productId: product?.id ?? "",
      designation: line.designation,
      reference: line.reference,
      supplierKey: key,
      qty: line.qty ? String(Math.round(line.qty * 1000) / 1000) : "",
      unit: gross ? (gross / 1000).toFixed(3) : "",
      discount: discount ? String(Math.round(discount * 100) / 100) : "",
      vatBp: vatBpOf(line.vatRate) ?? product?.vatBp ?? 1900,
      pack,
      sure: Boolean(match?.sure),
      per: product?.unitsPerCarton && product.unitsPerCarton > 1 ? product.unitsPerCarton : line.piecesParCarton || guessPerCarton(line.designation),
    }
  })
}
