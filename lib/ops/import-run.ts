import ExcelJS from "exceljs"
import type { OpsActivity } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import type { OpsContext } from "@/lib/ops/context"
import { ACTIVITIES } from "@/lib/ops/activities"
import { CUSTOMER_TYPES } from "@/lib/ops/customer-types"
import { matchGovernorate } from "@/lib/ops/tunisia"
import { canSeeLocation } from "@/lib/ops/access"
import { formatUnits } from "@/lib/ops/packaging"
import { IMPORT_SPECS, foldHeader, mapHeaders, parseCsv, parseDate, parseNumber, parseYesNo, textOf, type ImportKind } from "@/lib/ops/import-spec"

export type ImportLine = { line: number; action: "create" | "update" | "skip" | "error"; label: string; messages: string[] }
export type ImportReport = { kind: ImportKind; total: number; created: number; updated: number; skipped: number; errors: number; lines: ImportLine[]; missing: string[] }

const MAX_ROWS = 5000

/** Qui peut importer quoi. */
export function canImport(ctx: OpsContext, kind: ImportKind) {
  if (ctx.role === "ADMIN") return true
  if (kind === "articles" || kind === "stock") return ctx.canStock
  if (kind === "clients" || kind === "soldes-clients") return ctx.canSettings || ctx.seeAllClients
  return ctx.canPurchases || ctx.canFinance
}

function cellValue(value: ExcelJS.CellValue): unknown {
  if (value == null) return ""
  if (value instanceof Date) return value
  if (typeof value === "object") {
    const object = value as unknown as Record<string, unknown>
    if ("result" in object) return object.result ?? ""
    if ("richText" in object && Array.isArray(object.richText)) return (object.richText as Array<{ text: string }>).map((part) => part.text).join("")
    if ("text" in object) return object.text
    return ""
  }
  return value
}

/** Lit la première feuille d'un .xlsx, ou un .csv. Première ligne = en-têtes. */
export async function readSheet(file: File): Promise<unknown[][]> {
  const name = file.name.toLowerCase()
  if (name.endsWith(".csv") || file.type === "text/csv") return parseCsv(await file.text())
  if (!name.endsWith(".xlsx")) throw new Error("Format non pris en charge : enregistrez le fichier en .xlsx ou .csv")
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(Buffer.from(await file.arrayBuffer()) as unknown as ArrayBuffer)
  const sheet = workbook.worksheets[0]
  if (!sheet) return []
  const rows: unknown[][] = []
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const values: unknown[] = []
    for (let index = 1; index <= Math.max(row.cellCount, sheet.columnCount); index += 1) values.push(cellValue(row.getCell(index).value))
    if (values.some((value) => String(value ?? "").trim() !== "")) rows.push(values)
  })
  return rows
}

const fold = (value: unknown) => foldHeader(String(value ?? ""))
const digits = (value: unknown) => String(value ?? "").replace(/\D/g, "")
const millimes = (value: number | null) => (value == null ? null : Math.round(value * 1000))

function resolveActivity(value: unknown): OpsActivity | null {
  const key = fold(value)
  if (!key) return null
  const found = ACTIVITIES.find((item) => fold(item.value) === key || fold(item.label) === key || fold(item.short) === key)
  if (found) return found.value as OpsActivity
  if (key.includes("aliment")) return "GROS"
  if (key.includes("autre") || key.includes("hygien") || key.includes("entretien")) return "GROS_AUTRES"
  if (key.includes("import") || key.includes("negoce")) return "SOURCING"
  if (key.includes("voiture") || key.includes("auto")) return "VOITURES"
  if (key.includes("detail")) return "DETAIL"
  return null
}

function resolveCustomerType(value: unknown) {
  const key = fold(value)
  if (!key) return null
  return CUSTOMER_TYPES.find((type) => fold(type.value) === key || fold(type.label) === key || fold(type.plural) === key || fold(type.label).startsWith(key))?.value ?? null
}

function resolveRegime(value: unknown) {
  const key = fold(value)
  if (!key) return null
  if (key.startsWith("forf")) return "FORFAITAIRE"
  if (key.startsWith("exon")) return "EXONERE"
  if (key.startsWith("etr") || key.startsWith("import")) return "ETRANGER"
  if (key.startsWith("reel")) return "REEL"
  return undefined
}

/** Date par défaut d'une reprise de solde : 31/12 de l'année précédente (hors chiffres du mois). */
function openingDate() {
  return new Date(Date.UTC(new Date().getUTCFullYear() - 1, 11, 31, 11))
}

/**
 * Contrôle (commit = false) ou enregistre (commit = true) un import.
 * Le contrôle ne modifie rien et renvoie, ligne par ligne, ce qui serait créé, mis à jour ou refusé.
 */
export async function runImport(ctx: OpsContext, kind: ImportKind, sheet: unknown[][], commit: boolean): Promise<ImportReport> {
  const [header = [], ...body] = sheet
  const { mapping, missing } = mapHeaders(kind, header.map((value) => String(value ?? "")))
  const report: ImportReport = { kind, total: body.length, created: 0, updated: 0, skipped: 0, errors: 0, lines: [], missing }
  if (missing.length) return report
  if (body.length > MAX_ROWS) throw new Error(`Fichier trop long : ${MAX_ROWS} lignes maximum par import`)
  const get = (row: unknown[], key: string) => (mapping[key] === undefined ? undefined : row[mapping[key]])
  const push = (line: ImportLine) => {
    report.lines.push(line)
    if (line.action === "create") report.created += 1
    else if (line.action === "update") report.updated += 1
    else if (line.action === "skip") report.skipped += 1
    else report.errors += 1
  }

  if (kind === "articles") {
    const products = await prisma.opsProduct.findMany({ select: { id: true, sku: true, barcode: true } })
    const bySku = new Map(products.map((row) => [row.sku.trim().toUpperCase(), row]))
    const byBarcode = new Map(products.filter((row) => row.barcode).map((row) => [row.barcode as string, row]))
    const seen = new Set<string>()
    for (const [index, row] of body.entries()) {
      const line = index + 2
      const sku = textOf(get(row, "sku"), 60)
      const name = textOf(get(row, "name"), 191)
      const messages: string[] = []
      if (!sku) messages.push("Référence manquante")
      if (!name) messages.push("Désignation manquante")
      const key = sku?.toUpperCase() ?? ""
      if (sku && seen.has(key)) messages.push("Référence en double dans le fichier")
      const sell = parseNumber(get(row, "sell"))
      if (sell == null || sell < 0) messages.push("Prix gros HT invalide")
      const vatRaw = parseNumber(get(row, "vat"))
      const vatBp = vatRaw == null ? 1900 : Math.round(vatRaw * 100)
      if (![1900, 1300, 700, 0].includes(vatBp)) messages.push("TVA : 19, 13, 7 ou 0")
      const activityText = get(row, "activity")
      const activity = resolveActivity(activityText)
      if (String(activityText ?? "").trim() && !activity) messages.push("Activité inconnue")
      const barcode = textOf(get(row, "barcode"), 64)
      const perRaw = parseNumber(get(row, "per"))
      const per = perRaw == null ? null : Math.round(perRaw)
      if (per != null && (per < 1 || per > 10_000)) messages.push("Pièces par carton : nombre entier de 1 à 10 000")
      const unitBarcode = textOf(get(row, "unitBarcode"), 64)
      const existing = sku ? bySku.get(key) : undefined
      const barcodeOwner = barcode ? byBarcode.get(barcode) : undefined
      if (barcodeOwner && barcodeOwner.id !== existing?.id) messages.push("Code-barres déjà utilisé par un autre article")
      if (messages.length) {
        push({ line, action: "error", label: name || sku || "—", messages })
        continue
      }
      seen.add(key)
      const data = {
        name: name as string,
        barcode,
        vatBp,
        sellMillimes: millimes(sell) as number,
        semiMillimes: millimes(parseNumber(get(row, "semi"))),
        shopMillimes: millimes(parseNumber(get(row, "shop"))),
        ...(activity ? { activity } : {}),
        ...(per != null && per >= 1 && !existing ? { unitsPerCarton: per } : {}),
        ...(unitBarcode && (per ?? 1) > 1 ? { unitBarcode } : {}),
        ...(ctx.canSeeCosts && parseNumber(get(row, "cost")) != null ? { costMillimes: millimes(parseNumber(get(row, "cost"))) as number } : {}),
      }
      if (commit) {
        if (existing) await prisma.opsProduct.update({ where: { id: existing.id }, data })
        else {
          const created = await prisma.opsProduct.create({ data: { sku: sku as string, ...data } })
          bySku.set(key, { id: created.id, sku: created.sku, barcode: created.barcode })
          if (barcode) byBarcode.set(barcode, { id: created.id, sku: created.sku, barcode })
        }
      }
      push({ line, action: existing ? "update" : "create", label: `${sku} · ${name}`, messages: [] })
    }
  }

  if (kind === "clients") {
    const [customers, zones, users] = await Promise.all([
      prisma.opsCustomer.findMany({ select: { id: true, name: true, phone: true, taxId: true } }),
      prisma.opsZone.findMany({ select: { id: true, name: true, governorate: true } }),
      prisma.user.findMany({ where: { role: { in: ["ADMIN", "AGENT"] } }, select: { id: true, email: true } }),
    ])
    for (const [index, row] of body.entries()) {
      const line = index + 2
      const name = textOf(get(row, "name"), 120)
      const messages: string[] = []
      if (!name) messages.push("Nom du commerce manquant")
      const taxId = textOf(get(row, "taxId"), 40)
      const phone = textOf(get(row, "phone"), 40)
      const existing =
        (taxId && customers.find((row) => row.taxId && fold(row.taxId) === fold(taxId))) ||
        (phone && digits(phone).length >= 8 && customers.find((row) => row.phone && digits(row.phone) === digits(phone))) ||
        (name && customers.find((row) => fold(row.name) === fold(name))) ||
        undefined
      const typeText = get(row, "category")
      const category = resolveCustomerType(typeText)
      if (String(typeText ?? "").trim() && !category) messages.push("Type de client inconnu")
      const govText = get(row, "governorate")
      const governorate = matchGovernorate(textOf(govText))
      if (String(govText ?? "").trim() && !governorate) messages.push("Gouvernorat inconnu")
      const sectorText = textOf(get(row, "sector"))
      const zone = sectorText ? zones.find((item) => fold(item.name) === fold(sectorText) && (!governorate || !item.governorate || item.governorate === governorate)) : undefined
      if (sectorText && !zone) messages.push("Secteur inconnu : créez-le d’abord (Utilisateurs → Zones)")
      const sellerText = textOf(get(row, "seller"))
      const seller = sellerText ? users.find((user) => user.email?.toLowerCase() === sellerText.toLowerCase()) : undefined
      if (sellerText && !seller) messages.push("Vendeur inconnu (e-mail du compte)")
      const lat = parseNumber(get(row, "lat"))
      const lng = parseNumber(get(row, "lng"))
      if ((lat != null && Math.abs(lat) > 90) || (lng != null && Math.abs(lng) > 180)) messages.push("Coordonnées GPS invalides")
      if (messages.length) {
        push({ line, action: "error", label: name || "—", messages })
        continue
      }
      const data = {
        name: name as string,
        phone,
        taxId,
        cin: textOf(get(row, "cin"), 20),
        firstName: null,
        lastName: textOf(get(row, "managerName"), 120),
        nickname: textOf(get(row, "nickname")),
        address: textOf(get(row, "address")),
        delegation: textOf(get(row, "delegation")),
        city: textOf(get(row, "delegation")),
        ...(governorate ? { governorate } : {}),
        ...(category ? { category } : {}),
        ...(zone ? { zoneId: zone.id } : {}),
        ...(seller ? { sellerUserId: seller.id } : {}),
        ...(lat != null && lng != null ? { lat, lng } : {}),
        ...(parseNumber(get(row, "creditLimit")) != null ? { creditLimitMillimes: millimes(parseNumber(get(row, "creditLimit"))) as number } : {}),
        ...(parseNumber(get(row, "paymentDays")) != null ? { paymentDays: Math.max(0, Math.round(parseNumber(get(row, "paymentDays")) as number)) } : {}),
        ...(String(get(row, "withholding") ?? "").trim() ? { withholdingApplies: parseYesNo(get(row, "withholding")) } : {}),
      }
      if (commit) {
        if (existing) await prisma.opsCustomer.update({ where: { id: existing.id }, data })
        else {
          const created = await prisma.opsCustomer.create({ data: { ...data, openedByUserId: ctx.userId, openedAt: new Date() } })
          customers.push({ id: created.id, name: created.name, phone: created.phone, taxId: created.taxId })
        }
      } else if (!existing) customers.push({ id: `new-${line}`, name: name as string, phone, taxId })
      push({ line, action: existing && !existing.id.startsWith("new-") ? "update" : existing ? "skip" : "create", label: name as string, messages: existing?.id.startsWith("new-") ? ["En double dans le fichier : ignoré"] : [] })
    }
  }

  if (kind === "fournisseurs") {
    const suppliers = await prisma.opsSupplier.findMany({ select: { id: true, name: true, taxId: true } })
    for (const [index, row] of body.entries()) {
      const line = index + 2
      const name = textOf(get(row, "name"), 120)
      const messages: string[] = []
      if (!name) messages.push("Nom manquant")
      const taxId = textOf(get(row, "taxId"), 40)
      const regime = resolveRegime(get(row, "regime"))
      if (regime === undefined) messages.push("Régime : Réel, Forfaitaire, Exonéré ou Étranger")
      const govText = get(row, "governorate")
      const governorate = matchGovernorate(textOf(govText))
      if (String(govText ?? "").trim() && !governorate) messages.push("Gouvernorat inconnu")
      if (messages.length) {
        push({ line, action: "error", label: name || "—", messages })
        continue
      }
      const existing = (taxId && suppliers.find((row) => row.taxId && fold(row.taxId) === fold(taxId))) || (name && suppliers.find((row) => fold(row.name) === fold(name))) || undefined
      const data = {
        name: name as string,
        taxId,
        phone: textOf(get(row, "phone"), 40),
        contactName: textOf(get(row, "contactName")),
        address: textOf(get(row, "address")),
        delegation: textOf(get(row, "delegation")),
        city: textOf(get(row, "delegation")),
        ...(governorate ? { governorate } : {}),
        ...(regime ? { taxRegime: regime } : {}),
        ...(textOf(get(row, "currency"), 6) ? { currency: (textOf(get(row, "currency"), 6) as string).toUpperCase() } : {}),
        ...(parseNumber(get(row, "paymentDays")) != null ? { paymentDays: Math.max(0, Math.round(parseNumber(get(row, "paymentDays")) as number)) } : {}),
      }
      if (commit) {
        if (existing) await prisma.opsSupplier.update({ where: { id: existing.id }, data })
        else {
          const created = await prisma.opsSupplier.create({ data: { ...data, createdByUserId: ctx.userId } })
          suppliers.push({ id: created.id, name: created.name, taxId: created.taxId })
        }
      } else if (!existing) suppliers.push({ id: `new-${line}`, name: name as string, taxId })
      push({ line, action: existing && !existing.id.startsWith("new-") ? "update" : existing ? "skip" : "create", label: name as string, messages: existing?.id.startsWith("new-") ? ["En double dans le fichier : ignoré"] : [] })
    }
  }

  if (kind === "stock") {
    const [products, locations] = await Promise.all([
      prisma.opsProduct.findMany({ select: { id: true, sku: true, name: true, costMillimes: true, unitsPerCarton: true } }),
      prisma.opsLocation.findMany({ where: { active: true }, select: { id: true, name: true } }),
    ])
    const bySku = new Map(products.map((row) => [row.sku.trim().toUpperCase(), row]))
    for (const [index, row] of body.entries()) {
      const line = index + 2
      const sku = textOf(get(row, "sku"), 60)
      const product = sku ? bySku.get(sku.toUpperCase()) : undefined
      const locationName = textOf(get(row, "location"))
      const location = locationName ? locations.find((item) => fold(item.name) === fold(locationName)) : undefined
      const loose = parseNumber(get(row, "qty"))
      const cartons = parseNumber(get(row, "cartons"))
      const qty = loose == null && cartons == null ? null : (cartons ?? 0) * (product?.unitsPerCarton ?? 1) + (loose ?? 0)
      const messages: string[] = []
      if (!product) messages.push(sku ? "Référence inconnue : importez d’abord les articles" : "Référence manquante")
      if (!location) messages.push("Emplacement inconnu")
      else if (!canSeeLocation(ctx, location.id)) messages.push("Emplacement non autorisé")
      if (qty == null || qty < 0 || !Number.isInteger(qty)) messages.push("Quantité invalide (nombre entier)")
      if (messages.length || !product || !location || qty == null) {
        push({ line, action: "error", label: `${sku ?? "—"} · ${locationName ?? "—"}`, messages })
        continue
      }
      const cost = parseNumber(get(row, "cost"))
      if (commit) {
        const current = await prisma.opsStock.findUnique({ where: { productId_locationId: { productId: product.id, locationId: location.id } } })
        const delta = qty - (current?.onHand ?? 0)
        await prisma.opsStock.upsert({
          where: { productId_locationId: { productId: product.id, locationId: location.id } },
          update: { onHand: qty },
          create: { productId: product.id, locationId: location.id, onHand: qty, reserved: 0 },
        })
        if (delta !== 0) await prisma.opsStockMove.create({ data: { productId: product.id, locationId: location.id, qty: delta, reason: "ADJUST", ref: "IMPORT" } })
        if (cost != null && cost >= 0 && ctx.canSeeCosts) await prisma.opsProduct.update({ where: { id: product.id }, data: { costMillimes: millimes(cost) as number } })
      }
      push({ line, action: "update", label: `${product.name} · ${location.name} : ${formatUnits(qty, product)}`, messages: [] })
    }
  }

  if (kind === "soldes-clients") {
    const customers = await prisma.opsCustomer.findMany({ select: { id: true, name: true, phone: true, taxId: true, sellerUserId: true } })
    const year = new Date().getUTCFullYear()
    let sequence = await prisma.opsDocument.count({ where: { number: { startsWith: `SO-${year}-` } } })
    for (const [index, row] of body.entries()) {
      const line = index + 2
      const label = textOf(get(row, "customer")) ?? ""
      const customer =
        customers.find((row) => row.taxId && fold(row.taxId) === fold(label)) ||
        (digits(label).length >= 8 ? customers.find((row) => row.phone && digits(row.phone) === digits(label)) : undefined) ||
        customers.find((row) => fold(row.name) === fold(label))
      const amount = parseNumber(get(row, "amount"))
      const date = parseDate(get(row, "date")) ?? openingDate()
      const due = parseDate(get(row, "due"))
      const reference = textOf(get(row, "reference"), 60)
      const messages: string[] = []
      if (!customer) messages.push(label ? "Client inconnu : importez d’abord les clients" : "Client manquant")
      if (amount == null || amount <= 0) messages.push("Montant invalide")
      if (messages.length || !customer || amount == null) {
        push({ line, action: "error", label: label || "—", messages })
        continue
      }
      const key = `reprise:${customer.id}:${reference ?? `${amount}:${date.toISOString().slice(0, 10)}`}`
      const already = await prisma.opsDocument.findUnique({ where: { idempotencyKey: key }, select: { id: true } })
      if (already) {
        push({ line, action: "skip", label: customer.name, messages: ["Déjà importé"] })
        continue
      }
      if (commit) {
        sequence += 1
        await prisma.opsDocument.create({
          data: {
            number: `SO-${year}-${String(sequence).padStart(4, "0")}`,
            kind: "INVOICE",
            activity: "GROS",
            channel: "REPRISE",
            customerId: customer.id,
            sellerUserId: customer.sellerUserId ?? ctx.userId,
            htMillimes: 0,
            vatMillimes: 0,
            totalMillimes: millimes(amount) as number,
            dueDate: due ?? date,
            idempotencyKey: key,
            note: `Solde d’ouverture${reference ? ` · ${reference}` : ""} (import)`,
            createdAt: date,
          },
        })
      }
      push({ line, action: "create", label: `${customer.name} · ${amount.toFixed(3)} TND`, messages: [] })
    }
  }

  if (kind === "soldes-fournisseurs") {
    const suppliers = await prisma.opsSupplier.findMany({ select: { id: true, name: true, taxId: true } })
    const year = new Date().getUTCFullYear()
    let sequence = await prisma.opsPurchase.count({ where: { number: { startsWith: `SF-${year}-` } } })
    for (const [index, row] of body.entries()) {
      const line = index + 2
      const label = textOf(get(row, "supplier")) ?? ""
      const supplier = suppliers.find((row) => row.taxId && fold(row.taxId) === fold(label)) || suppliers.find((row) => fold(row.name) === fold(label))
      const amount = parseNumber(get(row, "amount"))
      const date = parseDate(get(row, "date")) ?? openingDate()
      const due = parseDate(get(row, "due"))
      const reference = textOf(get(row, "reference"), 60)
      const messages: string[] = []
      if (!supplier) messages.push(label ? "Fournisseur inconnu : importez d’abord les fournisseurs" : "Fournisseur manquant")
      if (amount == null || amount <= 0) messages.push("Montant invalide")
      if (messages.length || !supplier || amount == null) {
        push({ line, action: "error", label: label || "—", messages })
        continue
      }
      const already = await prisma.opsPurchase.findFirst({
        where: { supplierId: supplier.id, docKind: "REPRISE", ...(reference ? { invoiceRef: reference } : { htMillimes: millimes(amount) as number, createdAt: date }) },
        select: { id: true },
      })
      if (already) {
        push({ line, action: "skip", label: supplier.name, messages: ["Déjà importé"] })
        continue
      }
      if (commit) {
        sequence += 1
        await prisma.opsPurchase.create({
          data: {
            number: `SF-${year}-${String(sequence).padStart(4, "0")}`,
            supplierId: supplier.id,
            currency: "TND",
            fxMillimesPerUnit: 1000,
            landedMillimes: 0,
            htMillimes: millimes(amount) as number,
            vatMillimes: 0,
            docKind: "REPRISE",
            category: "REPRISE",
            invoiceRef: reference,
            dueDate: due ?? date,
            rasBp: 0,
            rasBase: "TTC",
            status: "OPEN",
            note: "Dette d’ouverture (import)",
            createdAt: date,
          },
        })
      }
      push({ line, action: "create", label: `${supplier.name} · ${amount.toFixed(3)} TND`, messages: [] })
    }
  }

  return report
}

/** Modèle Excel vide (en-têtes, exemple, aide) pour un type d'import. */
export async function templateWorkbook(kind: ImportKind) {
  const spec = IMPORT_SPECS[kind]
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet(spec.title.slice(0, 31))
  sheet.addRow(spec.columns.map((column) => (column.required ? `${column.label} *` : column.label)))
  sheet.addRow(spec.columns.map((column) => column.example ?? ""))
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } }
  sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF7C3AED" } }
  sheet.getRow(2).font = { italic: true, color: { argb: "FF64748B" } }
  spec.columns.forEach((column, index) => {
    sheet.getColumn(index + 1).width = Math.max(14, column.label.length + 4)
  })
  sheet.views = [{ state: "frozen", ySplit: 1 }]
  const help = workbook.addWorksheet("Aide")
  help.addRow(["Colonne", "Obligatoire", "Contenu attendu", "Autres noms acceptés"])
  help.getRow(1).font = { bold: true }
  for (const column of spec.columns) help.addRow([column.label, column.required ? "oui" : "", column.hint ?? "", (column.aliases ?? []).join(", ")])
  help.addRow([])
  help.addRow(["La ligne 2 de la première feuille est un exemple : remplacez-la ou supprimez-la."])
  help.getColumn(1).width = 26
  help.getColumn(3).width = 50
  help.getColumn(4).width = 50
  return workbook.xlsx.writeBuffer()
}
