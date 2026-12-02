"use client"

import { useEffect, useMemo, useState } from "react"
import { sellAction } from "@/app/actions/ops"
import { formatTnd } from "@/lib/ops/money"
import { consumeLocalStock } from "@/lib/ops/stock"
import { enqueueSale, flushQueue, readPack, readQueue, savePack, type TourPack } from "./offline-store"

type Product = TourPack["products"][number]
type CartLine = { productId: string; name: string; qty: number; unitHtMillimes: number }

const field = "mt-1 w-full rounded-xl border border-[#e2e8f0] bg-white px-3 py-3 text-base"

export function TerrainDesk({
  products,
  customers,
  locations,
  stocks,
  printBase,
}: {
  products: TourPack["products"]
  customers: TourPack["customers"]
  locations: TourPack["locations"]
  stocks: TourPack["stocks"]
  printBase: string
}) {
  const initial = useMemo<TourPack>(
    () => ({ products, customers, locations, stocks, savedAt: Date.now() }),
    [products, customers, locations, stocks],
  )
  const [pack, setPack] = useState(initial)
  const [barcode, setBarcode] = useState("")
  const [query, setQuery] = useState("")
  const [cart, setCart] = useState<CartLine[]>([])
  const [customerId, setCustomerId] = useState("")
  const [locationId, setLocationId] = useState(locations.find((item) => item.kind === "VAN")?.id || locations[0]?.id || "")
  const [kind, setKind] = useState<"TICKET" | "DELIVERY" | "INVOICE">("TICKET")
  const [method, setMethod] = useState<"CASH" | "CHECK" | "TRAITE" | "TRANSFER" | "CREDIT">("CASH")
  const [paid, setPaid] = useState("")
  const [due, setDue] = useState("")
  const [message, setMessage] = useState("")
  const [scanning, setScanning] = useState(false)
  const [online, setOnline] = useState(true)
  const [pending, setPending] = useState(0)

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
      flushQueue()
        .then(() => fetch("/api/ops/tour-pack"))
        .then((response) => (response.ok ? response.json() : null))
        .then((fresh: TourPack | null) => {
          if (!fresh?.products) return
          setPack(fresh)
          savePack(fresh).catch(() => undefined)
        })
        .catch(() => undefined)
        .finally(() => readQueue().then((queue) => setPending(queue.length)))
    }
    return () => {
      window.removeEventListener("online", mark)
      window.removeEventListener("offline", mark)
    }
  }, [initial])

  const byCode = useMemo(() => {
    const map = new Map<string, Product>()
    for (const product of pack.products) {
      if (product.barcode) map.set(product.barcode, product)
      map.set(product.sku.toLowerCase(), product)
    }
    return map
  }, [pack.products])

  const visible = pack.products
    .map((product) => {
      const row = pack.stocks.find((stock) => stock.productId === product.id && stock.locationId === locationId)
      return { ...product, qty: row ? row.onHand - row.reserved : 0 }
    })
    .filter((product) => {
      const text = `${product.name} ${product.sku} ${product.barcode || ""}`.toLowerCase()
      return !query || text.includes(query.toLowerCase())
    })

  const totalHt = cart.reduce((sum, line) => sum + line.qty * line.unitHtMillimes, 0)

  function addProduct(product: Product) {
    const row = pack.stocks.find((stock) => stock.productId === product.id && stock.locationId === locationId)
    const left = row ? row.onHand - row.reserved : 0
    const inCart = cart.find((line) => line.productId === product.id)?.qty ?? 0
    if (left - inCart < 1) {
      setMessage("Plus de stock dans la voiture pour cet article")
      return
    }
    setCart((current) => {
      const found = current.find((line) => line.productId === product.id)
      if (found) return current.map((line) => (line.productId === product.id ? { ...line, qty: line.qty + 1 } : line))
      return [...current, { productId: product.id, name: product.name, qty: 1, unitHtMillimes: product.sellMillimes }]
    })
    setMessage(product.name)
  }

  function onBarcode(value: string) {
    const product = byCode.get(value.trim()) || byCode.get(value.trim().toLowerCase())
    if (!product) {
      setMessage("Code inconnu dans le catalogue de la voiture")
      return
    }
    addProduct(product)
    setBarcode("")
  }

  async function scan() {
    setScanning(true)
    try {
      const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector
      if (!Detector || !navigator.mediaDevices) {
        setMessage("Saisissez le code : la caméra Chrome n'est pas disponible.")
        return
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } })
      const video = document.createElement("video")
      video.srcObject = stream
      await video.play()
      const detector = new Detector({ formats: ["ean_13", "ean_8", "code_128", "qr_code"] })
      const started = Date.now()
      let found = ""
      while (!found && Date.now() - started < 8000) {
        const codes = await detector.detect(video)
        found = codes[0]?.rawValue || ""
        if (!found) await new Promise((resolve) => setTimeout(resolve, 250))
      }
      stream.getTracks().forEach((track) => track.stop())
      if (found) onBarcode(found)
      else setMessage("Aucun code lu")
    } catch {
      setMessage("Caméra refusée. Saisissez le code.")
    } finally {
      setScanning(false)
    }
  }

  async function keepOffline(payload: unknown, idempotencyKey: string, lines: Array<{ productId: string; qty: number }>) {
    const stocks = consumeLocalStock(pack.stocks, locationId, lines)
    const next = { ...pack, stocks, savedAt: Date.now() }
    setPack(next)
    await savePack(next)
    await enqueueSale({ idempotencyKey, payload })
    setPending((count) => count + 1)
    setCart([])
    setMessage("Hors ligne : vente gardée dans le téléphone. Elle part au retour du réseau.")
  }

  async function submit() {
    if (!cart.length) {
      setMessage("Panier vide")
      return
    }
    const idempotencyKey = crypto.randomUUID()
    const lines = cart.map((line) => ({ productId: line.productId, qty: line.qty, unitHtMillimes: line.unitHtMillimes }))
    const payload = {
      kind,
      activity: "GROS" as const,
      customerId: customerId || null,
      locationId,
      idempotencyKey,
      lines,
      payments: [{ method, amountMillimes: paid ? Math.round(Number(paid) * 1000) : 0, dueDate: due || null }],
    }
    try {
      consumeLocalStock(pack.stocks, locationId, lines)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Stock insuffisant")
      return
    }
    if (!navigator.onLine) {
      await keepOffline(payload, idempotencyKey, lines)
      return
    }
    try {
      const result = await sellAction(payload)
      if (!result.ok) {
        setMessage("error" in result ? result.error : "Vente refusée")
        return
      }
      setCart([])
      setMessage(`Vente ${result.number}`)
      window.open(`${printBase}/ventes/${result.id}/print?format=${kind === "INVOICE" ? "a4" : "thermal"}`, "_blank")
      const fresh = await fetch("/api/ops/tour-pack").then((response) => (response.ok ? response.json() : null))
      if (fresh?.products) {
        setPack(fresh)
        await savePack(fresh)
      }
      await flushQueue()
      setPending((await readQueue()).length)
    } catch {
      await keepOffline(payload, idempotencyKey, lines)
    }
  }

  return (
    <div className="space-y-3 pb-28 sm:pb-0">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className={online ? "text-emerald-800" : "text-amber-800"}>{online ? "En ligne" : "Hors ligne"}</span>
        <span>{pending} vente{pending > 1 ? "s" : ""} en attente</span>
      </div>
      {!pack.savedAt ? null : (
        <p className="text-xs text-[#64748b]">
          Catalogue du {new Date(pack.savedAt).toLocaleString("fr-TN")}
          {pack.products.length === 0 ? " — ouvrez cette page une fois avec le réseau." : ""}
        </p>
      )}
      <div className="flex gap-2">
        <input
          value={barcode}
          onChange={(event) => setBarcode(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") onBarcode(barcode)
          }}
          placeholder="Code-barres ou SKU"
          className="min-h-12 w-full rounded-xl border border-[#e2e8f0] bg-white px-3 text-base"
        />
        <button type="button" onClick={scan} className="min-h-12 shrink-0 rounded-xl bg-[#0f172a] px-4 text-sm font-semibold text-white">
          {scanning ? "…" : "Caméra"}
        </button>
      </div>
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Chercher dans la voiture" className={field} />
      <ul className="max-h-64 space-y-2 overflow-auto">
        {visible.map((product) => (
          <li key={product.id}>
            <button
              type="button"
              onClick={() => addProduct(product)}
              className="flex min-h-12 w-full items-center justify-between rounded-xl border border-[#e2e8f0] bg-white px-3 text-left text-sm"
            >
              <span className="text-left">
                <span className="block font-medium">{product.name}</span>
                <span className="block text-xs text-[#64748b]">{formatTnd(product.sellMillimes)} HT · {product.qty} encore dans ce lieu{product.barcode ? ` · ${product.barcode}` : ""}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {cart.length ? (
        <ul className="divide-y divide-[#e2e8f0] rounded-xl border border-[#e2e8f0] bg-white">
          {cart.map((line) => (
            <li key={line.productId} className="flex items-center justify-between gap-3 px-3 py-3 text-sm">
              <span>{line.name}</span>
              <span className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={line.qty}
                  onChange={(event) =>
                    setCart((current) =>
                      current.map((item) => (item.productId === line.productId ? { ...item, qty: Number(event.target.value) } : item)),
                    )
                  }
                  className="w-16 rounded-lg border px-2 py-2 text-base"
                />
                {formatTnd(line.qty * line.unitHtMillimes)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          Voiture
          <select value={locationId} onChange={(event) => setLocationId(event.target.value)} className={field}>
            {pack.locations.map((location) => (
              <option key={location.id} value={location.id}>{location.name}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Client
          <select value={customerId} onChange={(event) => setCustomerId(event.target.value)} className={field}>
            <option value="">Comptoir</option>
            {pack.customers.map((customer) => (
              <option key={customer.id} value={customer.id}>{customer.name} · {customer.city || customer.category}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Document
          <select value={kind} onChange={(event) => setKind(event.target.value as typeof kind)} className={field}>
            <option value="TICKET">Ticket</option>
            <option value="DELIVERY">Bon de livraison</option>
            <option value="INVOICE">Facture</option>
          </select>
        </label>
        <label className="block text-sm">
          Encaissement
          <select value={method} onChange={(event) => setMethod(event.target.value as typeof method)} className={field}>
            <option value="CASH">Espèces</option>
            <option value="CHECK">Chèque</option>
            <option value="TRAITE">Traite</option>
            <option value="TRANSFER">Virement</option>
            <option value="CREDIT">Crédit</option>
          </select>
        </label>
        <label className="block text-sm">
          Montant encaissé
          <input value={paid} inputMode="decimal" onChange={(event) => setPaid(event.target.value)} placeholder="Vide = total" className={field} />
        </label>
        <label className="block text-sm">
          Échéance
          <input type="date" value={due} onChange={(event) => setDue(event.target.value)} className={field} />
        </label>
      </div>
      <p className="text-sm font-semibold">HT {formatTnd(totalHt)}</p>
      {message ? <p className="text-sm">{message}</p> : null}
      <div className="fixed inset-x-0 bottom-16 z-20 border-t border-[#e2e8f0] bg-[#f8fafc] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <button type="button" onClick={submit} className="min-h-12 w-full rounded-xl bg-[#7c3aed] text-base font-semibold text-white">
          Valider la vente
        </button>
      </div>
    </div>
  )
}
