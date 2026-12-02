"use client"

import { useEffect, useMemo, useState } from "react"
import { AlertTriangle, Check, Minus, Plus, Printer, ScanLine, Search, ShoppingCart, X } from "lucide-react"
import { sellAction } from "@/app/actions/ops"
import { SALE_CHANNELS, type SaleChannel } from "@/lib/ops/config"
import { formatTnd } from "@/lib/ops/money"
import { consumeLocalStock } from "@/lib/ops/stock"
import { CustomerField } from "./customer-field"
import { BarcodeScanner } from "./barcode-scanner"
import { saleActivity } from "@/lib/ops/activities"
import { listPrice } from "@/lib/ops/pricing"
import { formatUnits, packSizeFor, perCarton, priceIn, sellsByUnit, type SaleUnit } from "@/lib/ops/packaging"
import { enqueueSale, readPack, readQueue, refreshPack, savePack, type TourPack } from "./offline-store"
import { PrinterButton, printTicket, readPrinterSettings, rememberCompany, rememberedCompany, type PrinterMode } from "./ticket-printer"
import type { TicketData } from "@/lib/ops/ticket"
import { documentKind, paymentMethod } from "@/lib/ops/labels"
import { customerHealth, HEALTH_COLORS, methodAllowedFor } from "@/lib/ops/customer-health"
import { CHECKIN_RADIUS_M, formatDistance } from "@/lib/ops/live"
import { usePosition } from "./field-utils"
import { distanceTo } from "./customer-picker"

type Product = TourPack["products"][number]
type CartLine = { productId: string; unit: SaleUnit; name: string; qty: number; unitHtMillimes: number }

const sameLine = (line: { productId: string; unit: SaleUnit }, productId: string, unit: SaleUnit) => line.productId === productId && line.unit === unit

/** Prix TTC d'un prix HT (le vendeur voit et annonce des prix TTC). */
const ttcOf = (htMillimes: number, vatBp: number) => Math.round((htMillimes * (10_000 + vatBp)) / 10_000)
/** Montant tapé au téléphone : « 12,5 » comme « 12.5 ». */
const amountOf = (value: string) => {
  const parsed = Number(value.replace(/\s/g, "").replace(",", "."))
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 1000) : 0
}
const PAY_LABEL: Record<string, string> = { CHECK: "chèque", TRAITE: "traite", TRANSFER: "virement", CREDIT: "crédit" }

const field =
  "mt-1.5 block w-full min-h-11 rounded-xl border-0 bg-white px-3 text-base text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500 sm:text-sm"

function defaultLocationId(
  channel: SaleChannel,
  locations: TourPack["locations"],
) {
  if (channel === "DROP") return ""
  if (channel === "TERRAIN") {
    return locations.find((item) => item.kind === "VAN")?.id || locations[0]?.id || ""
  }
  return (
    locations.find((item) => item.kind === "SHOP")?.id ||
    locations.find((item) => item.kind === "DEPOT")?.id ||
    locations[0]?.id ||
    ""
  )
}

export function SaleDesk({
  products,
  customers,
  locations,
  stocks,
  printBase,
  defaultChannel = "MAGASIN",
  titleHint,
  tourId = null,
  initialCustomerId = "",
  showChannels = false,
  allowedKinds = ["DELIVERY", "INVOICE", "TICKET"],
  allowPriceEdit = false,
  allowedMethods = ["CASH", "CREDIT", "CHECK", "TRAITE", "TRANSFER"],
  canEditCustomer = false,
  lockedLocationId = null,
}: {
  products: TourPack["products"]
  customers: TourPack["customers"]
  locations: TourPack["locations"]
  stocks: TourPack["stocks"]
  printBase: string
  defaultChannel?: SaleChannel
  titleHint?: string
  tourId?: string | null
  initialCustomerId?: string
  showChannels?: boolean
  /** Documents et modes de paiement permis à ce compte (droits). */
  allowedKinds?: Array<"TICKET" | "DELIVERY" | "INVOICE">
  allowedMethods?: Array<"CASH" | "CHECK" | "TRAITE" | "TRANSFER" | "CREDIT">
  /** Droit « Modifier le prix de vente ». */
  allowPriceEdit?: boolean
  /** Droit « Modifier les fiches clients » (depuis le terrain). */
  canEditCustomer?: boolean
  /** Vendeur ambulant : la voiture de sa tournée, sans choix d'un autre stock. */
  lockedLocationId?: string | null
}) {
  const initial = useMemo<TourPack>(
    () => ({ products, customers, locations, stocks, savedAt: Date.now() }),
    [products, customers, locations, stocks],
  )
  const [pack, setPack] = useState(initial)
  const [channel, setChannel] = useState<SaleChannel>(defaultChannel)
  // Position du téléphone pendant la vente terrain : clients les plus proches et contrôle du passage.
  const position = usePosition(channel === "TERRAIN")
  // Prix du canal : prix magasin (POS) au comptoir s'il existe, sinon prix de gros.
  // Le prix d'une pièce se calcule depuis celui du carton.
  const priceFor = (product: Product, unit: SaleUnit = "CARTON") =>
    priceIn(listPrice(product, { channel, customerCategory: pack.customers.find((customer) => customer.id === customerId)?.category }), product, unit)
  const [, setBarcode] = useState("")
  const [query, setQuery] = useState("")
  const [cart, setCart] = useState<CartLine[]>([])
  const [customerId, setCustomerId] = useState(initialCustomerId)
  useEffect(() => {
    setCart((current) =>
      current.map((line) => {
        const product = pack.products.find((item) => item.id === line.productId)
        return product ? { ...line, unitHtMillimes: priceFor(product, line.unit) } : line
      }),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerId])
  const [locationId, setLocationId] = useState(() => lockedLocationId || defaultLocationId(defaultChannel, locations))
  // Le premier document permis est proposé (BL, puis facture, puis ticket).
  const [kind, setKind] = useState<"TICKET" | "DELIVERY" | "INVOICE">(() => (["DELIVERY", "INVOICE", "TICKET"] as const).find((value) => allowedKinds.includes(value)) ?? "DELIVERY")
  const [method, setMethod] = useState<"CASH" | "CHECK" | "TRAITE" | "TRANSFER" | "CREDIT">("CASH")
  const [paid, setPaid] = useState("")
  // Prix TTC en cours de saisie (ligne → texte), pour ne pas arrondir pendant la frappe.
  const [priceDraft, setPriceDraft] = useState<Record<string, string>>({})
  const [due, setDue] = useState("")
  const [reference, setReference] = useState("")
  const [notice, setNotice] = useState<{ text: string; tone: "error" | "warn" | "ok" | "info"; at: number } | null>(null)
  const message = notice?.text ?? ""
  /** Erreur par défaut : bien visible, vibration du téléphone, et rappel en haut de l'écran. */
  const setMessage = (text: string, tone: "error" | "warn" | "ok" | "info" = "error") => {
    setNotice(text ? { text, tone, at: Date.now() } : null)
    if (text && tone === "error") {
      try {
        navigator.vibrate?.([120, 60, 120])
      } catch {
        // pas de vibreur
      }
    }
  }
  const [toastOff, setToastOff] = useState(0)
  useEffect(() => {
    if (notice?.tone !== "error") return
    const timer = window.setTimeout(() => setToastOff(notice.at), 6000)
    return () => window.clearTimeout(timer)
  }, [notice])
  const [paidTouched, setPaidTouched] = useState(false)
  const [chooseStock, setChooseStock] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [online, setOnline] = useState(true)
  const [pending, setPending] = useState(0)
  const [lastTicket, setLastTicket] = useState<TicketData | null>(null)
  const [lastSaleId, setLastSaleId] = useState<string | null>(null)
  /** Dernière vente enregistrée : le bouton « Valider » devient « Imprimer le ticket » tant que le panier est vide. */
  const [justSaved, setJustSaved] = useState<{ id: string | null; number: string; kind: "TICKET" | "DELIVERY" | "INVOICE" } | null>(null)
  const [printing, setPrinting] = useState(false)

  useEffect(() => {
    setOnline(navigator.onLine)
    const mark = () => setOnline(navigator.onLine)
    window.addEventListener("online", mark)
    window.addEventListener("offline", mark)
    readPack().then((cached) => {
      if (!navigator.onLine && cached) setPack(cached)
      else savePack(initial).catch(() => undefined)
    })
    readQueue().then((queue) => setPending(queue.length))
    if (navigator.onLine) {
      // Ventes en attente envoyées d'abord, puis stock rechargé (moins ce qui reste dans le téléphone).
      refreshPack()
        .then((fresh) => {
          if (fresh?.products) setPack(fresh)
        })
        .catch(() => undefined)
        .finally(() => readQueue().then((queue) => setPending(queue.length)))
    }
    return () => {
      window.removeEventListener("online", mark)
      window.removeEventListener("offline", mark)
    }
  }, [initial])

  useEffect(() => {
    setLocationId(lockedLocationId || defaultLocationId(channel, pack.locations))
    setCart([])
    if (channel === "DROP") setKind("INVOICE")
  }, [channel, pack.locations, lockedLocationId])

  // Code du carton → carton, code de la pièce → pièce.
  const byCode = useMemo(() => {
    const map = new Map<string, { product: Product; unit: SaleUnit }>()
    for (const product of pack.products) {
      map.set(product.sku.toLowerCase(), { product, unit: "CARTON" })
      if (product.unitBarcode && sellsByUnit(product)) map.set(product.unitBarcode, { product, unit: "UNIT" })
      if (product.barcode) map.set(product.barcode, { product, unit: "CARTON" })
    }
    return map
  }, [pack.products])

  /** Pièces déjà dans le panier pour un article (cartons et pièces confondus). */
  const piecesInCart = (productId: string, lines: CartLine[] = cart) => {
    const product = pack.products.find((item) => item.id === productId)
    return lines.filter((line) => line.productId === productId).reduce((sum, line) => sum + line.qty * (product ? packSizeFor(product, line.unit) : 1), 0)
  }

  const locationOptions = pack.locations.filter((location) => {
    if (lockedLocationId) return location.id === lockedLocationId
    if (channel === "TERRAIN") return location.kind === "VAN" || location.kind === "DEPOT"
    if (channel === "MAGASIN" || channel === "WEB") return location.kind === "SHOP" || location.kind === "DEPOT"
    return true
  })

  const visible = pack.products
    .map((product) => {
      if (channel === "DROP") return { ...product, qty: 999 }
      const row = pack.stocks.find((stock) => stock.productId === product.id && stock.locationId === locationId)
      return { ...product, qty: row ? row.onHand - row.reserved : 0 }
    })
    .filter((product) => {
      const text = `${product.name} ${product.sku} ${product.barcode || ""} ${product.unitBarcode || ""}`.toLowerCase()
      return !query || text.includes(query.toLowerCase())
    })
  // En voiture : seulement ce qui est à bord (les ruptures encombrent l'écran du vendeur). Un article déjà au panier reste visible.
  const vanOnly = channel === "TERRAIN" && pack.locations.find((location) => location.id === locationId)?.kind === "VAN"
  const hiddenOut = vanOnly ? visible.filter((product) => product.qty <= 0 && !cart.some((line) => line.productId === product.id)).length : 0
  const shown = vanOnly ? visible.filter((product) => product.qty > 0 || cart.some((line) => line.productId === product.id)) : visible

  const totalHt = cart.reduce((sum, line) => sum + line.qty * line.unitHtMillimes, 0)
  const linesTtc = cart.reduce((sum, line) => {
    const vat = pack.products.find((product) => product.id === line.productId)?.vatBp ?? 1900
    return sum + Math.round((line.qty * line.unitHtMillimes * (10_000 + vat)) / 10_000)
  }, 0)
  // Droit de timbre (1 TND) sur ticket et facture, pas sur BL : compris dans ce que le client paie.
  const stamp = cart.length && kind !== "DELIVERY" ? 1000 : 0
  const totalTtc = linesTtc + stamp
  const asAmount = (millimes: number) => (millimes / 1000).toFixed(3).replace(".", ",")
  useEffect(() => {
    const chosen = pack.customers.find((row) => row.id === customerId)
    if (chosen && !methodAllowedFor(chosen.saleStatus, method)) setMethod("CASH")
  }, [customerId, method, pack.customers])
  // Espèces : le montant reçu est le total, déjà écrit (le vendeur ne le change que s'il reçoit moins).
  useEffect(() => {
    if (paidTouched) return
    setPaid(method === "CASH" && totalTtc > 0 ? asAmount(totalTtc) : "")
  }, [method, totalTtc, paidTouched])

  function addProduct(product: Product, unit: SaleUnit = "CARTON") {
    const size = packSizeFor(product, unit)
    if (channel !== "DROP") {
      const row = pack.stocks.find((stock) => stock.productId === product.id && stock.locationId === locationId)
      const left = (row ? row.onHand - row.reserved : 0) - piecesInCart(product.id)
      if (left < size) {
        setMessage(unit === "CARTON" && sellsByUnit(product) && left > 0 ? "Plus de carton complet : vendez à la pièce" : "Stock insuffisant sur cet emplacement")
        return
      }
    }
    setCart((current) => {
      const found = current.find((line) => sameLine(line, product.id, unit))
      if (found) return current.map((line) => (sameLine(line, product.id, unit) ? { ...line, qty: line.qty + 1 } : line))
      return [...current, { productId: product.id, unit, name: product.name, qty: 1, unitHtMillimes: priceFor(product, unit) }]
    })
    setMessage(`${product.name}${perCarton(product) > 1 ? (unit === "UNIT" ? " · pièce" : " · carton") : ""}`, "info")
  }

  /** Passe une ligne du carton à la pièce (ou l'inverse), au prix catalogue. */
  function switchUnit(line: CartLine) {
    const product = pack.products.find((item) => item.id === line.productId)
    if (!product || !sellsByUnit(product)) return
    const unit: SaleUnit = line.unit === "CARTON" ? "UNIT" : "CARTON"
    setCart((current) => {
      const rest = current.filter((item) => !sameLine(item, line.productId, line.unit))
      const target = rest.find((item) => sameLine(item, line.productId, unit))
      if (target) return rest.map((item) => (item === target ? { ...item, qty: item.qty + line.qty } : item))
      return [...rest, { ...line, unit, unitHtMillimes: priceFor(product, unit) }]
    })
  }

  function onBarcode(value: string) {
    const entry = byCode.get(value.trim()) || byCode.get(value.trim().toLowerCase())
    if (!entry) {
      setMessage("Code inconnu dans le catalogue")
      return
    }
    addProduct(entry.product, entry.unit)
    setBarcode("")
  }

  // Caméra plein écran (le vendeur voit ce qu'il vise) ; le code lu ajoute l'article.
  function scan() {
    setScanning(true)
  }

  /** Le vendeur imprime sur l'imprimante ticket ; le magasin garde l'impression du navigateur par défaut. */
  const printerFallback: PrinterMode = channel === "TERRAIN" ? "bluetooth" : "system"

  /** Impression d'une vente enregistrée : contenu officiel lu sur le serveur. */
  async function printSale(id: string, saleKind: typeof kind, asked = false) {
    const settings = readPrinterSettings(printerFallback)
    setLastSaleId(id)
    const systemUrl = `${printBase}/ventes/${id}/print?format=${saleKind === "INVOICE" && channel !== "TERRAIN" ? "a4" : "thermal"}`
    // Impression automatique seulement avec une imprimante réglée (bouton « Imprimante ») ; sinon le bouton « Imprimer le ticket ».
    if (!asked && (!settings.configured || settings.mode === "none")) return
    // Demandée sans imprimante réglée : page d'impression du téléphone.
    if (settings.mode === "system" || (asked && (!settings.configured || settings.mode === "none"))) {
      window.open(systemUrl, "_blank")
      return
    }
    try {
      const response = await fetch(`/api/ops/ticket/${id}`, { cache: "no-store" })
      const data = (await response.json()) as { ok: boolean; ticket?: TicketData; error?: string }
      if (!data.ok || !data.ticket) throw new Error(data.error || "Ticket indisponible")
      rememberCompany(data.ticket.company)
      setLastTicket(data.ticket)
      await printTicket(data.ticket, settings, systemUrl)
    } catch (error) {
      setMessage(`Vente enregistrée, impression impossible : ${error instanceof Error ? error.message : "erreur"}. Réimprimez depuis « Réimprimer ».`)
    }
  }

  /** Vente gardée hors ligne : ticket provisoire calculé dans le téléphone. */
  function offlineTicket(saleKind: typeof kind, lines: CartLine[]): TicketData {
    const vat = new Map<number, { base: number; vat: number }>()
    const rows = lines.map((line) => {
      const product = pack.products.find((item) => item.id === line.productId)
      const vatBp = product?.vatBp ?? 1900
      const totalHt = line.qty * line.unitHtMillimes
      const lineVat = Math.round((totalHt * vatBp) / 10_000)
      const row = vat.get(vatBp) ?? { base: 0, vat: 0 }
      row.base += totalHt
      row.vat += lineVat
      vat.set(vatBp, row)
      const size = product ? packSizeFor(product, line.unit) : 1
      return { label: line.name, qty: size > 1 ? `${line.qty} ct x${size}` : product && perCarton(product) > 1 ? `${line.qty} pc` : String(line.qty), unitHt: line.unitHtMillimes, vatBp, totalHt, totalTtc: totalHt + lineVat }
    })
    const ht = rows.reduce((sum, row) => sum + row.totalHt, 0)
    const vatTotal = [...vat.values()].reduce((sum, row) => sum + row.vat, 0)
    const timbre = saleKind === "DELIVERY" ? 0 : 1000
    const total = ht + vatTotal + timbre
    const cash = Math.min(total, amountOf(paid))
    const customer = pack.customers.find((item) => item.id === customerId)
    const place = pack.locations.find((item) => item.id === locationId)
    return {
      company: rememberedCompany(),
      title: documentKind(saleKind).toUpperCase(),
      number: "",
      provisional: true,
      date: new Date().toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }),
      van: place?.kind === "VAN" ? place.name : undefined,
      customer: customer ? { name: customer.name, taxId: customer.taxId ?? null, phone: customer.phone ?? null, city: customer.city ?? null } : null,
      lines: rows,
      vat: [...vat.entries()].sort((a, b) => b[0] - a[0]).map(([rateBp, row]) => ({ rateBp, ...row })),
      ht,
      vatTotal,
      timbre,
      total,
      paid: cash,
      payments: [
        ...(cash > 0 ? [{ label: paymentMethod("CASH"), amount: cash }] : []),
        ...(method !== "CASH" && total - cash > 0 ? [{ label: `${paymentMethod(method)} (reste)`, amount: total - cash, due: due ? new Date(`${due}T12:00:00`).toLocaleDateString("fr-FR") : null }] : []),
      ],
      footer: saleKind === "DELIVERY" ? "Marchandise recue conforme" : "Merci de votre confiance",
    }
  }

  async function keepOffline(payload: unknown, idempotencyKey: string, lines: Array<{ productId: string; qty: number }>) {
    const settings = readPrinterSettings(printerFallback)
    const ticket = offlineTicket(kind, cart)
    setLastTicket(ticket)
    setJustSaved({ id: null, number: "provisoire", kind })
    if (settings.mode !== "system" && settings.configured) {
      printTicket(ticket, settings).catch(() => setMessage("Vente gardée hors ligne. Imprimante non joignable : réimprimez plus tard.", "warn"))
    }
    if (channel !== "DROP" && locationId) {
      const stocksNext = consumeLocalStock(pack.stocks, locationId, lines)
      const next = { ...pack, stocks: stocksNext, savedAt: Date.now() }
      setPack(next)
      await savePack(next)
    }
    await enqueueSale({ idempotencyKey, payload })
    setPending((count) => count + 1)
    setCart([])
    setPaidTouched(false)
    setMessage("Hors ligne : vente gardée dans le téléphone. Elle partira toute seule au retour du réseau.", "warn")
  }

  const openByCustomerOf = (id: string) =>
    (pack.debts ?? []).filter((debt) => debt.customerId === id).reduce((sum, debt) => sum + Math.max(0, debt.totalMillimes - debt.paidMillimes), 0)
  const healthOf = (customer: TourPack["customers"][number]) =>
    customerHealth({
      saleStatus: customer.saleStatus,
      alertNote: customer.alertNote,
      creditLimitMillimes: customer.creditLimitMillimes,
      paymentDays: customer.paymentDays,
      debts: (pack.debts ?? []).filter((debt) => debt.customerId === customer.id),
    })

  async function submit() {
    if (!cart.length) {
      setMessage("Panier vide")
      return
    }
    if (channel !== "DROP" && !locationId) {
      setMessage("Choisissez un emplacement de stock")
      return
    }
    {
      const chosen = pack.customers.find((row) => row.id === customerId)
      const state = chosen ? healthOf(chosen) : null
      if (state?.allowed === "NONE") {
        setMessage(`${chosen?.name} : vente bloquée par la direction. Vous pouvez seulement encaisser ce qu’il doit (Ma journée → Encaisser).`)
        return
      }
      if (state?.allowed === "CASH" && (method !== "CASH" || (amountOf(paid) > 0 && amountOf(paid) < totalTtc - 5))) {
        setMessage(`${chosen?.name} paie comptant seulement : encaissez le total en espèces.`)
        return
      }
    }
    if ((method === "TRAITE" || method === "CREDIT") && !customerId) {
      setMessage(`Choisissez le client : une vente en ${PAY_LABEL[method]} doit être au nom d’un client`)
      return
    }
    if (method === "TRAITE" && !due) {
      setMessage("Indiquez l’échéance de la traite")
      return
    }
    // Plafond de crédit vérifié dans le téléphone (aussi hors ligne) : la marchandise ne part pas
    // pour une vente que le serveur refuserait au retour du réseau.
    {
      const customer = pack.customers.find((row) => row.id === customerId)
      const cash = method === "CASH" ? Math.min(amountOf(paid) || totalTtc, totalTtc) : Math.min(amountOf(paid), totalTtc)
      const credit = Math.max(0, totalTtc - cash)
      const limit = customer?.creditLimitMillimes ?? 0
      const owed = openByCustomerOf(customerId)
      if (customer && credit > 0 && limit > 0 && owed + credit > limit) {
        setMessage(
          `Plafond de crédit dépassé pour ${customer.name} : il doit déjà ${formatTnd(owed)}, plafond ${formatTnd(limit)}. Encaissez au moins ${formatTnd(owed + credit - limit)} de plus, ou demandez au bureau de relever le plafond.`,
        )
        return
      }
    }
    if (method !== "CASH" && amountOf(paid) >= totalTtc) {
      setMessage(`Les espèces couvrent tout : choisissez « Espèces », ou baissez le montant reçu`)
      return
    }
    const idempotencyKey = crypto.randomUUID()
    const lines = cart.map((line) => ({ productId: line.productId, qty: line.qty, unit: line.unit, unitHtMillimes: line.unitHtMillimes }))
    // Stock local en pièces.
    const pieceLines = [...new Set(cart.map((line) => line.productId))].map((productId) => ({ productId, qty: piecesInCart(productId) }))
    const payload = {
      kind,
      activity: saleActivity(cart.map((line) => pack.products.find((product) => product.id === line.productId)?.activity)),
      channel,
      customerId: customerId || null,
      locationId: channel === "DROP" ? null : locationId,
      skipStock: channel === "DROP",
      idempotencyKey,
      tourId: channel === "TERRAIN" ? tourId : null,
      geo: channel === "TERRAIN" && position ? { lat: position.lat, lng: position.lng, accuracy: position.accuracy } : null,
      lines,
      payments:
        method === "CASH"
          ? // Total laissé tel quel (ou plus, monnaie rendue) : le serveur encaisse le total exact qu'il calcule.
            [{ method, amountMillimes: amountOf(paid) >= totalTtc - 5 ? 0 : amountOf(paid), dueDate: due || null, reference }]
          : [
              ...(amountOf(paid) ? [{ method: "CASH" as const, amountMillimes: amountOf(paid) }] : []),
              { method, amountMillimes: 0, dueDate: due || null, reference },
            ],
    }
    if (channel !== "DROP") {
      try {
        consumeLocalStock(pack.stocks, locationId, pieceLines)
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Stock insuffisant")
        return
      }
    }
    // Sans réseau, ou client ajouté sur place et pas encore reçu : la vente part après lui.
    if (!navigator.onLine || pack.customers.find((customer) => customer.id === customerId)?.local) {
      await keepOffline(payload, idempotencyKey, pieceLines)
      return
    }
    try {
      const result = await sellAction(payload)
      if (!result.ok) {
        setMessage("error" in result ? result.error : "Vente refusée")
        return
      }
      setCart([])
      setPaidTouched(false)
      setMessage(`Vente ${result.number} enregistrée`, "ok")
      setJustSaved({ id: result.id, number: result.number, kind })
      // La vente est faite : impression et mise à jour du téléphone se font à côté, sans jamais la bloquer.
      void printSale(result.id, kind)
      void (async () => {
        try {
          const fresh = await refreshPack()
          if (fresh?.products) setPack(fresh)
          setPending((await readQueue()).length)
        } catch {
          // réseau perdu juste après la vente : le stock du téléphone se mettra à jour plus tard
        }
      })()
      return
    } catch {
      await keepOffline(payload, idempotencyKey, pieceLines)
    }
  }

  function setQty(productId: string, unit: SaleUnit, qty: number) {
    setCart((current) =>
      qty <= 0
        ? current.filter((line) => !sameLine(line, productId, unit))
        : current.map((line) => (sameLine(line, productId, unit) ? { ...line, qty: Math.round(qty) } : line)),
    )
  }

  const itemCount = cart.reduce((sum, line) => sum + line.qty, 0)
  const docLabel = kind === "DELIVERY" ? "le BL" : kind === "INVOICE" ? "la facture" : "le ticket"
  const selectedCustomer = pack.customers.find((customer) => customer.id === customerId)
  const openByCustomer = new Map<string, number>()
  for (const debt of pack.debts ?? []) {
    openByCustomer.set(debt.customerId, (openByCustomer.get(debt.customerId) ?? 0) + Math.max(0, debt.totalMillimes - debt.paidMillimes))
  }
  const PAY = ([
    { value: "CASH", label: "Espèces" },
    { value: "CREDIT", label: "Crédit" },
    { value: "CHECK", label: "Chèque" },
    { value: "TRAITE", label: "Traite" },
    { value: "TRANSFER", label: "Virement" },
  ] as Array<{ value: typeof method; label: string }>)
    .filter((item) => item.value === "CASH" || allowedMethods.includes(item.value))
    // Client « comptant seulement » : ni crédit, ni chèque, ni traite.
    .filter((item) => !selectedCustomer || methodAllowedFor(selectedCustomer.saleStatus, item.value))
  const selectedHealth = selectedCustomer ? healthOf(selectedCustomer) : null
  // Le client le plus proche (moins de 300 m) est proposé tant qu'aucun client n'est choisi.
  const nearest =
    !customerId && position
      ? pack.customers
          .map((customer) => ({ customer, meters: distanceTo(position, customer) }))
          .filter((row): row is { customer: TourPack["customers"][number]; meters: number } => row.meters != null && row.meters <= CHECKIN_RADIUS_M)
          .sort((a, b) => a.meters - b.meters)[0] ?? null
      : null
  // Ticket en dernier : sur le terrain, on vend surtout au BL ou à la facture.
  const DOCS = ([
    { value: "DELIVERY", label: "BL" },
    { value: "INVOICE", label: "Facture" },
    { value: "TICKET", label: "Ticket" },
  ] as Array<{ value: typeof kind; label: string }>).filter((item) => allowedKinds.includes(item.value))
  const segment = (active: boolean) =>
    `min-h-10 flex-1 rounded-lg px-2 text-sm font-semibold transition ${active ? "bg-white text-violet-700 shadow-sm" : "text-slate-500 hover:text-slate-800"}`

  return (
    <div className="space-y-4 pb-36 lg:pb-0">
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 ${online ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
          <span className={`h-2 w-2 rounded-full ${online ? "bg-emerald-500" : "bg-amber-500"}`} />
          {online ? "En ligne" : "Hors ligne — les ventes sont gardées"}
        </span>
        {pending > 0 ? <span className="rounded-full bg-amber-50 px-3 py-1.5 text-amber-800">{pending} vente(s) à synchroniser</span> : null}
        {titleHint ? <span className="hidden font-normal text-slate-500 sm:inline">{titleHint}</span> : null}
        <span className="ml-auto flex items-center gap-2">
          {lastTicket || lastSaleId ? (
            <button
              type="button"
              onClick={() => {
                if (lastTicket) printTicket(lastTicket, readPrinterSettings(printerFallback)).catch((error) => setMessage(error instanceof Error ? error.message : "Impression impossible"))
                else if (lastSaleId) void printSale(lastSaleId, kind, true)
              }}
              className="inline-flex min-h-10 items-center rounded-xl bg-white px-3 text-sm font-semibold text-slate-700 ring-1 ring-inset ring-slate-200"
            >
              {lastTicket ? "Réimprimer" : "Imprimer le ticket"}
            </button>
          ) : null}
          <PrinterButton fallback={printerFallback} />
        </span>
      </div>

      {showChannels ? (
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
          {SALE_CHANNELS.map((item) => (
            <button key={item.value} type="button" onClick={() => setChannel(item.value)} className={`${segment(channel === item.value)} whitespace-nowrap px-3`} title={item.hint}>
              {item.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
        <section className="min-w-0 space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && query.trim()) {
                    const code = byCode.get(query.trim()) || byCode.get(query.trim().toLowerCase())
                    if (code) {
                      addProduct(code.product, code.unit)
                      setQuery("")
                    }
                  }
                }}
                placeholder="Article, code-barres ou SKU"
                className="block min-h-12 w-full rounded-2xl border-0 bg-white pl-11 pr-3 text-base shadow-sm ring-1 ring-inset ring-slate-200 outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-violet-500"
              />
            </div>
            <button
              type="button"
              onClick={scan}
              className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-2xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <ScanLine className="h-5 w-5" />
              <span className="hidden sm:inline">{scanning ? "Lecture…" : "Scanner"}</span>
            </button>
          </div>

          {shown.length === 0 ? (
            <p className="rounded-2xl bg-white px-4 py-10 text-center text-sm text-slate-500 ring-1 ring-slate-900/[0.06]">
              {hiddenOut ? "Rien de disponible dans la voiture pour cette recherche." : "Aucun article trouvé."}
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
              {shown.map((product) => {
                const inCart = piecesInCart(product.id)
                const left = product.qty - inCart
                const per = perCarton(product)
                const byUnit = sellsByUnit(product)
                const out = channel !== "DROP" && left < (byUnit ? 1 : per)
                const cartonOut = channel !== "DROP" && left < per
                return (
                  <li key={product.id} className="relative">
                    <button
                      type="button"
                      onClick={() => addProduct(product, byUnit ? "UNIT" : "CARTON")}
                      disabled={out}
                      className={`relative flex h-full w-full flex-col rounded-2xl bg-white p-3 text-left shadow-sm ring-inset transition active:scale-[0.98] ${
                        inCart ? "ring-2 ring-violet-500" : "ring-1 ring-slate-200 hover:ring-violet-300"
                      } ${out ? "opacity-45" : ""} pb-16`}
                    >
                      {inCart ? (
                        <span className="absolute -right-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-violet-600 px-1.5 text-xs font-bold text-white">
                          {formatUnits(inCart, product)}
                        </span>
                      ) : null}
                      {product.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={product.imageUrl} alt="" loading="lazy" className="mb-2 aspect-[4/3] w-full rounded-xl object-cover" />
                      ) : (
                        <span className="mb-2 flex aspect-[4/3] w-full items-center justify-center rounded-xl bg-slate-50 text-lg font-bold text-slate-300">
                          {product.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <span className="line-clamp-2 text-sm font-semibold leading-5 text-slate-900">{product.name}</span>
                      {per > 1 ? <span className="text-[11px] text-slate-400">Carton de {per}</span> : null}
                      <span className={`mt-auto pt-2 text-[11px] font-medium ${out ? "text-rose-600" : "text-slate-400"}`}>
                        {channel === "DROP" ? "Sans stock local" : out ? "Rupture" : `${formatUnits(left, product)} en stock`}
                      </span>
                    </button>
                    {/* Un bouton par façon de vendre : carton seul si l'article ne se vend pas à la pièce. */}
                    <div className={`absolute inset-x-2 bottom-2 grid gap-1.5 ${byUnit ? "grid-cols-2" : "grid-cols-1"}`}>
                      {byUnit ? (
                        <button
                          type="button"
                          disabled={out}
                          onClick={() => addProduct(product, "UNIT")}
                          className="rounded-xl bg-white px-1 py-1.5 text-center leading-tight text-violet-800 ring-2 ring-inset ring-violet-500 disabled:opacity-40"
                        >
                          <span className="block text-[10px] font-semibold">+ Pièce</span>
                          <span className="block text-xs font-bold tabular-nums">{formatTnd(ttcOf(priceFor(product, "UNIT"), product.vatBp))}</span>
                        </button>
                      ) : null}
                      <button
                        type="button"
                        disabled={cartonOut}
                        onClick={() => addProduct(product, "CARTON")}
                        className="rounded-xl bg-violet-700 px-1 py-1.5 text-center leading-tight text-white shadow-sm shadow-violet-700/30 disabled:opacity-40"
                      >
                        <span className="block text-[10px] font-semibold">{per > 1 ? "+ Carton" : "+ Ajouter"}</span>
                        <span className="block text-xs font-bold tabular-nums">{formatTnd(ttcOf(priceFor(product, "CARTON"), product.vatBp))}</span>
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          {hiddenOut ? <p className="text-center text-xs text-slate-400">{hiddenOut} article(s) en rupture dans la voiture, non affiché(s).</p> : null}
        </section>

        <aside id="ops-cart" className="min-w-0 scroll-mt-20 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-900/[0.06] sm:p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                <ShoppingCart className="h-5 w-5 text-violet-600" /> Panier
              </h2>
              {cart.length ? (
                <button type="button" onClick={() => setCart([])} className="text-xs font-semibold text-slate-400 hover:text-rose-600">
                  Vider
                </button>
              ) : null}
            </div>

            <div className="mt-4 text-[13px] font-medium text-slate-700">
              Client
              {nearest ? (
                <button
                  type="button"
                  onClick={() => setCustomerId(nearest.customer.id)}
                  className="mt-1.5 flex w-full items-center gap-2 rounded-2xl bg-emerald-50 px-3 py-2.5 text-left text-sm text-emerald-900 ring-1 ring-inset ring-emerald-200 hover:bg-emerald-100"
                >
                  <span className="text-lg" aria-hidden>📍</span>
                  <span className="min-w-0 flex-1">
                    Vous êtes chez <b>{nearest.customer.name}</b> ? <span className="text-emerald-700">({formatDistance(nearest.meters)})</span>
                  </span>
                  <span className="shrink-0 font-semibold text-emerald-700">Choisir</span>
                </button>
              ) : null}
              <CustomerField
                customers={pack.customers}
                zones={pack.zones ?? []}
                openByCustomer={openByCustomer}
                position={position}
                healthOf={healthOf}
                value={customerId}
                onChange={setCustomerId}
                onCreated={(customer) =>
                  setPack((current) =>
                    current.customers.some((row) => row.id === customer.id) ? current : { ...current, customers: [...current.customers, customer] },
                  )
                }
                canEdit={canEditCustomer}
                onUpdated={(customer) =>
                  setPack((current) => {
                    const next = { ...current, customers: current.customers.map((row) => (row.id === customer.id ? { ...row, ...customer } : row)) }
                    savePack(next).catch(() => undefined)
                    return next
                  })
                }
              />
              {selectedHealth && selectedHealth.level !== "ok" ? (
                <div
                  className="mt-2 rounded-2xl px-3 py-2.5 text-sm ring-1 ring-inset"
                  style={{ background: `${HEALTH_COLORS[selectedHealth.level]}14`, color: HEALTH_COLORS[selectedHealth.level], borderColor: HEALTH_COLORS[selectedHealth.level] }}
                  role="alert"
                >
                  <p className="font-bold">⚠ {selectedHealth.title}</p>
                  <ul className="mt-0.5 space-y-0.5 font-medium text-slate-800">
                    {selectedHealth.lines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            {cart.length === 0 ? (
              <p className="mt-4 rounded-2xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">Touchez un article pour l’ajouter.</p>
            ) : (
              <ul className="mt-4 max-h-[38vh] space-y-2 overflow-y-auto pr-1">
                {cart.map((line) => {
                  const product = pack.products.find((item) => item.id === line.productId)
                  const per = product ? perCarton(product) : 1
                  return (
                  <li key={`${line.productId}:${line.unit}`} className="rounded-2xl bg-slate-50 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold leading-5 text-slate-900">{line.name}</p>
                        {per > 1 ? (
                          product && sellsByUnit(product) ? (
                            <div className="mt-1 inline-flex rounded-lg bg-white p-0.5 text-[11px] font-semibold ring-1 ring-inset ring-slate-200">
                              {(["CARTON", "UNIT"] as const).map((unit) => (
                                <button
                                  key={unit}
                                  type="button"
                                  onClick={() => (line.unit === unit ? undefined : switchUnit(line))}
                                  className={`rounded-md px-2 py-0.5 ${line.unit === unit ? "bg-violet-600 text-white" : "text-slate-500"}`}
                                >
                                  {unit === "CARTON" ? `Carton de ${per}` : "Pièce"}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <p className="text-[11px] text-slate-400">Carton de {per}</p>
                          )
                        ) : null}
                      </div>
                      <button type="button" onClick={() => setQty(line.productId, line.unit, 0)} className="text-slate-300 hover:text-rose-600" aria-label="Retirer">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="flex items-center rounded-xl bg-white ring-1 ring-inset ring-slate-200">
                        <button type="button" onClick={() => setQty(line.productId, line.unit, line.qty - 1)} className="flex h-10 w-10 items-center justify-center text-slate-500" aria-label="Moins">
                          <Minus className="h-4 w-4" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          value={line.qty}
                          aria-label="Quantité"
                          onChange={(event) => setQty(line.productId, line.unit, Number(event.target.value))}
                          className="h-10 w-12 border-0 bg-transparent text-center text-base font-semibold tabular-nums outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (product) addProduct(product, line.unit)
                          }}
                          className="flex h-10 w-10 items-center justify-center text-slate-500"
                          aria-label="Plus"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                      {(() => {
                        const vat = product?.vatBp ?? 1900
                        const key = `${line.productId}:${line.unit}`
                        const lineTtc = Math.round((line.qty * line.unitHtMillimes * (10_000 + vat)) / 10_000)
                        return (
                          <div className="text-right">
                            {allowPriceEdit ? (
                              <label className="flex items-center justify-end gap-1.5 text-xs text-slate-400">
                                PU TTC
                                <input
                                  inputMode="decimal"
                                  aria-label="Prix unitaire TTC"
                                  value={priceDraft[key] ?? (ttcOf(line.unitHtMillimes, vat) / 1000).toFixed(3)}
                                  onChange={(event) => {
                                    const typed = event.target.value
                                    setPriceDraft((current) => ({ ...current, [key]: typed }))
                                    // Le serveur reçoit le HT : TTC ÷ (1 + TVA).
                                    const ht = Math.round((amountOf(typed) * 10_000) / (10_000 + vat))
                                    setCart((current) => current.map((item) => (sameLine(item, line.productId, line.unit) ? { ...item, unitHtMillimes: ht } : item)))
                                  }}
                                  onBlur={() => setPriceDraft((current) => {
                                    const next = { ...current }
                                    delete next[key]
                                    return next
                                  })}
                                  className="h-10 w-24 rounded-xl border-0 bg-white px-2 text-right text-base font-semibold tabular-nums text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500"
                                />
                              </label>
                            ) : (
                              <span className="block text-xs tabular-nums text-slate-500">PU TTC {formatTnd(ttcOf(line.unitHtMillimes, vat))}</span>
                            )}
                            <span className="mt-0.5 block text-sm font-bold tabular-nums text-slate-900">{formatTnd(lineTtc)}</span>
                          </div>
                        )
                      })()}
                    </div>
                  </li>
                  )
                })}
              </ul>
            )}

            <div className="mt-4 space-y-3">
              <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
                {DOCS.map((item) => (
                  <button key={item.value} type="button" onClick={() => setKind(item.value)} className={segment(kind === item.value)}>
                    {item.label}
                  </button>
                ))}
              </div>
              {/* Modes de paiement : sur 2 lignes au téléphone plutôt qu'une ligne coupée. */}
              <div className={`grid gap-1 rounded-xl bg-slate-100 p-1 ${PAY.length > 3 ? "grid-cols-3 sm:grid-cols-5" : "grid-cols-3"} ${PAY.length <= 2 ? "!grid-cols-2" : ""}`}>
                {PAY.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => {
                      setMethod(item.value)
                      // Traite : échéance proposée à 30 jours (modifiable).
                      if (item.value === "TRAITE" && !due) setDue(new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10))
                    }}
                    className={`${segment(method === item.value)} whitespace-nowrap px-1`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {method !== "CASH" ? (
                <div className="grid grid-cols-2 gap-2">
                  <label className="col-span-2 block text-[13px] font-medium text-slate-700">
                    Espèces reçues maintenant (facultatif)
                    <input
                      value={paid}
                      inputMode="decimal"
                      onChange={(event) => {
                        setPaidTouched(true)
                        setPaid(event.target.value)
                      }}
                      placeholder="0"
                      className={field}
                    />
                  </label>
                  <div className="col-span-2 grid grid-cols-2 gap-2 rounded-xl bg-violet-50 p-2.5 text-xs ring-1 ring-inset ring-violet-100">
                    <span className="text-slate-600">
                      Espèces
                      <b className="block text-sm tabular-nums text-slate-900">{formatTnd(Math.min(amountOf(paid), totalTtc))}</b>
                    </span>
                    <span className="text-right text-slate-600">
                      Reste en {PAY_LABEL[method]}
                      <b className="block text-sm tabular-nums text-violet-700">{formatTnd(Math.max(0, totalTtc - amountOf(paid)))}</b>
                    </span>
                    {stamp ? <span className="col-span-2 text-[11px] text-slate-500">Timbre fiscal compris</span> : null}
                  </div>
                  <label className="block text-[13px] font-medium text-slate-700">
                    Échéance{method === "TRAITE" ? " *" : ""}
                    <input type="date" value={due} required={method === "TRAITE"} onChange={(event) => setDue(event.target.value)} className={field} />
                  </label>
                  <label className="block text-[13px] font-medium text-slate-700">
                    N° / banque
                    <input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Réf." className={field} />
                  </label>
                </div>
              ) : (
                <label className="block text-[13px] font-medium text-slate-700">
                  Montant reçu en espèces
                  <input
                    value={paid}
                    inputMode="decimal"
                    onFocus={(event) => event.target.select()}
                    onChange={(event) => {
                      setPaidTouched(true)
                      setPaid(event.target.value)
                    }}
                    placeholder={asAmount(totalTtc)}
                    className={`${field} text-lg font-semibold tabular-nums`}
                  />
                  {amountOf(paid) > 0 && amountOf(paid) < totalTtc ? (
                    <span className="mt-1 block text-xs text-amber-700">Le reste ({formatTnd(totalTtc - amountOf(paid))}) restera dû par le client.</span>
                  ) : null}
                </label>
              )}
              {(method === "CREDIT" || method === "TRAITE") && !selectedCustomer ? (
                <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">Choisissez un client pour vendre en {PAY_LABEL[method]}.</p>
              ) : null}

              {channel === "TERRAIN" && pack.locations.find((location) => location.id === locationId)?.kind === "VAN" && !chooseStock ? (
                // Le vendeur vend depuis sa voiture du jour (choisie dans « Ma journée ») : rien à choisir ici.
                <p className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
                  <span>
                    Stock : <b className="text-slate-800">{pack.locations.find((location) => location.id === locationId)?.name}</b> (votre voiture du jour)
                  </span>
                  {locationOptions.length > 1 ? (
                    <button type="button" onClick={() => setChooseStock(true)} className="shrink-0 font-semibold text-violet-700">
                      Autre stock
                    </button>
                  ) : null}
                </p>
              ) : channel !== "DROP" ? (
                <label className="block text-[13px] font-medium text-slate-700">
                  Stock utilisé
                  <select value={locationId} onChange={(event) => setLocationId(event.target.value)} className={field}>
                    {(locationOptions.length ? locationOptions : pack.locations).map((location) => (
                      <option key={location.id} value={location.id}>
                        {location.name} · {location.kind === "VAN" ? "Voiture" : location.kind === "SHOP" ? "Magasin" : "Dépôt"}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-500">Dropshipping : le fournisseur livre, pas de sortie de stock.</p>
              )}

              <dl className="space-y-1 rounded-2xl bg-slate-50 p-3 text-sm">
                <div className="flex justify-between text-slate-500">
                  <dt>Total HT</dt>
                  <dd className="tabular-nums">{formatTnd(totalHt)}</dd>
                </div>
                {stamp ? (
                  <div className="flex justify-between text-slate-500">
                    <dt>Timbre fiscal</dt>
                    <dd className="tabular-nums">{formatTnd(stamp)}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between text-base font-bold text-slate-900">
                  <dt>Total à payer</dt>
                  <dd className="tabular-nums">{formatTnd(totalTtc)}</dd>
                </div>
                {kind === "DELIVERY" ? <p className="text-[11px] text-slate-400">BL sans timbre</p> : null}
              </dl>

              {notice ? (
                <p
                  key={notice.at}
                  role={notice.tone === "error" ? "alert" : "status"}
                  className={`flex items-start gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                    notice.tone === "error"
                      ? "animate-[ops-shake_0.35s_ease-in-out] bg-rose-50 text-rose-800 ring-2 ring-rose-300"
                      : notice.tone === "warn"
                        ? "bg-amber-50 text-amber-900 ring-1 ring-amber-200"
                        : notice.tone === "ok"
                          ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                          : "bg-violet-50 text-violet-800"
                  }`}
                >
                  {notice.tone === "error" ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : null}
                  <span>{notice.text}</span>
                </p>
              ) : null}

              {!cart.length && justSaved ? (
                // Vente enregistrée : le même bouton sert à imprimer (il redevient « Valider » dès qu'on ajoute un article).
                <button
                  type="button"
                  disabled={printing}
                  onClick={async () => {
                    setPrinting(true)
                    try {
                      if (justSaved.id) await printSale(justSaved.id, justSaved.kind, true)
                      else if (lastTicket) await printTicket(lastTicket, readPrinterSettings(printerFallback))
                    } catch (error) {
                      setMessage(error instanceof Error ? error.message : "Impression impossible")
                    } finally {
                      setPrinting(false)
                    }
                  }}
                  className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-base font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  <Printer className="h-5 w-5" /> Imprimer {justSaved.kind === "DELIVERY" ? "le BL" : justSaved.kind === "INVOICE" ? "la facture" : "le ticket"} {justSaved.number}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={submit}
                  disabled={!cart.length}
                  className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-violet-600 text-base font-bold text-white shadow-lg shadow-violet-600/20 transition hover:bg-violet-700 disabled:opacity-50"
                >
                  <Check className="h-5 w-5" strokeWidth={3} /> Valider {docLabel}
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>

      {notice?.tone === "error" && toastOff !== notice.at ? (
        <button
          type="button"
          key={`toast-${notice.at}`}
          onClick={() => setNotice(null)}
          className="fixed inset-x-3 top-3 z-[60] flex items-start gap-2 rounded-2xl bg-rose-600 px-4 py-3 text-left text-sm font-semibold text-white shadow-2xl shadow-rose-600/30 lg:hidden"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <span className="flex-1">{notice.text}</span>
          <X className="h-4 w-4 shrink-0 opacity-80" />
        </button>
      ) : null}
      {scanning ? (
        <BarcodeScanner
          onClose={() => setScanning(false)}
          onResult={(code) => {
            setScanning(false)
            onBarcode(code)
          }}
        />
      ) : null}
      {cart.length ? (
        <div className="fixed inset-x-3 bottom-[88px] z-30 lg:hidden">
          <button
            type="button"
            onClick={() => document.getElementById("ops-cart")?.scrollIntoView({ behavior: "smooth", block: "start" })}
            className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl bg-violet-600 px-5 text-white shadow-xl shadow-violet-600/30"
          >
            <span className="flex items-center gap-2 text-sm font-semibold">
              <ShoppingCart className="h-5 w-5" /> {itemCount} article(s)
            </span>
            <span className="text-base font-bold">Panier · {formatTnd(totalTtc)}</span>
          </button>
        </div>
      ) : null}
    </div>
  )
}
