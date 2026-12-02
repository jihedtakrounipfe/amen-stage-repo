import type { TourPack } from "@/lib/ops/tour-pack"
import type { FieldOp } from "@/lib/ops/field-ops"
import { packSizeFor, type SaleUnit } from "@/lib/ops/packaging"

export type { TourPack } from "@/lib/ops/tour-pack"

const DB_NAME = "amen-ops"
const DB_VERSION = 1
const QUEUE_MIRROR = "amen-ops-queue"
const OPS_MIRROR = "amen-ops-ops"
const FAILED_MIRROR = "amen-ops-failed"

/** Événement émis quand la file change (ajout, synchro) : les écrans se mettent à jour. */
export const QUEUE_EVENT = "amen-ops-queue"

export type QueuedSale = {
  idempotencyKey: string
  payload: unknown
}

export type QueuedOp = FieldOp

export type FailedSale = QueuedSale & { error: string; at: number; kind?: "sale" | "op" | "customer" }

/** Client ajouté sur le terrain (peut-être sans réseau). Les photos sont gardées à part. */
export type QueuedCustomer = {
  id: string
  at: number
  fields: Record<string, string>
  photoKinds: string[]
}

export type StoredPhoto = { kind: string; blob: Blob }

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv")
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function put(key: string, value: unknown) {
  return openDb().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction("kv", "readwrite")
        tx.objectStore("kv").put(value, key)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
      }),
  )
}

function get<T>(key: string): Promise<T | null> {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction("kv", "readonly")
        const request = tx.objectStore("kv").get(key)
        request.onsuccess = () => resolve((request.result as T) ?? null)
        request.onerror = () => reject(request.error)
      }),
  )
}

function mirror(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Stockage plein ou bloqué : IndexedDB reste la source principale.
  }
}

function fromMirror<T>(key: string): T[] {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]") as T[]
  } catch {
    return []
  }
}

function notify() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(QUEUE_EVENT))
}

/* ---------- Pack de tournée ---------- */

/**
 * Enregistre le pack. Les écrans de vente n'envoient parfois qu'une partie du pack
 * (articles, clients, stock) : on garde alors le programme du jour et les crédits déjà présents.
 */
export async function savePack(pack: TourPack) {
  const current = await get<TourPack>("pack").catch(() => null)
  const next: TourPack = {
    ...pack,
    me: pack.me ?? current?.me,
    vanLocationId: pack.vanLocationId !== undefined ? pack.vanLocationId : current?.vanLocationId,
    day: pack.day ?? current?.day,
    debts: pack.debts ?? current?.debts,
    zones: pack.zones ?? current?.zones,
    // Clients créés hors ligne et pas encore reçus par le serveur : on les garde visibles.
    customers: [
      ...pack.customers,
      ...(current?.customers ?? []).filter((row) => row.local && !pack.customers.some((fresh) => fresh.id === row.id)),
    ],
  }
  await put("pack", next)
}

export async function readPack() {
  return get<TourPack>("pack")
}

/**
 * Stock du serveur moins les ventes encore gardées dans le téléphone (pas encore reçues par le serveur) :
 * le vendeur ne revoit jamais en stock un carton déjà vendu hors ligne.
 */
export function withoutPendingSales(pack: TourPack, queue: QueuedSale[]): TourPack["stocks"] {
  const stocks = pack.stocks.map((row) => ({ ...row }))
  for (const item of queue) {
    const payload = item.payload as { locationId?: string | null; skipStock?: boolean; lines?: Array<{ productId?: string; qty: number; unit?: SaleUnit }> } | null
    if (!payload?.locationId || payload.skipStock) continue
    for (const line of payload.lines ?? []) {
      if (!line.productId) continue
      const product = pack.products.find((row) => row.id === line.productId)
      const pieces = Math.round(line.qty) * (product ? packSizeFor(product, line.unit ?? "CARTON") : 1)
      const row = stocks.find((stock) => stock.productId === line.productId && stock.locationId === payload.locationId)
      if (row) row.onHand = Math.max(0, row.onHand - pieces)
    }
  }
  return stocks
}

/**
 * Télécharge un pack frais. Les ventes en attente partent d'abord ; celles qui restent dans le téléphone
 * sont retirées du stock reçu. Renvoie null sans réseau ou si la session a expiré.
 */
export async function refreshPack(): Promise<TourPack | null> {
  try {
    if (navigator.onLine) await flushQueue().catch(() => undefined)
    const response = await fetch("/api/ops/tour-pack", { cache: "no-store" })
    if (!response.ok) return null
    const fresh = (await response.json()) as TourPack
    if (!fresh?.products) return null
    const pending = await readQueue()
    const adjusted = pending.length ? { ...fresh, stocks: withoutPendingSales(fresh, pending) } : fresh
    await savePack(adjusted)
    return (await readPack()) ?? adjusted
  } catch {
    return null
  }
}

/* ---------- File des ventes ---------- */

export async function readQueue(): Promise<QueuedSale[]> {
  const stored = await get<QueuedSale[]>("queue")
  return stored ?? fromMirror<QueuedSale>(QUEUE_MIRROR)
}

export async function writeQueue(queue: QueuedSale[]) {
  mirror(QUEUE_MIRROR, queue)
  await put("queue", queue)
}

export async function enqueueSale(item: QueuedSale) {
  const queue = await readQueue()
  // L'heure réelle de la vente part avec elle (la synchro peut avoir lieu le soir).
  const payload =
    item.payload && typeof item.payload === "object" && !("occurredAt" in (item.payload as object))
      ? { ...(item.payload as object), occurredAt: Date.now() }
      : item.payload
  queue.push({ ...item, payload })
  await writeQueue(queue)
  notify()
}

/* ---------- File des visites et encaissements ---------- */

export async function readOps(): Promise<QueuedOp[]> {
  const stored = await get<QueuedOp[]>("ops")
  return stored ?? fromMirror<QueuedOp>(OPS_MIRROR)
}

export async function writeOps(ops: QueuedOp[]) {
  mirror(OPS_MIRROR, ops)
  await put("ops", ops)
}

export async function enqueueOp(op: QueuedOp) {
  const ops = await readOps()
  if (!ops.some((row) => row.key === op.key)) ops.push(op)
  await writeOps(ops)
  notify()
}

/* ---------- Nouveaux clients ---------- */

const CUSTOMERS_MIRROR = "amen-ops-customers"

export async function readCustomers(): Promise<QueuedCustomer[]> {
  const stored = await get<QueuedCustomer[]>("customers")
  return stored ?? fromMirror<QueuedCustomer>(CUSTOMERS_MIRROR)
}

async function writeCustomers(rows: QueuedCustomer[]) {
  mirror(CUSTOMERS_MIRROR, rows)
  await put("customers", rows)
}

/** Garde le nouveau client et ses photos dans le téléphone, et l'ajoute tout de suite à la liste. */
export async function enqueueCustomer(row: QueuedCustomer, photos: StoredPhoto[], listed: TourPack["customers"][number]) {
  if (photos.length) await put(`photos:${row.id}`, photos)
  const rows = await readCustomers()
  if (!rows.some((item) => item.id === row.id)) rows.push(row)
  await writeCustomers(rows)
  const pack = await readPack()
  if (pack && !pack.customers.some((customer) => customer.id === listed.id)) {
    await put("pack", { ...pack, customers: [...pack.customers, { ...listed, local: true }] })
  }
  notify()
}

async function sendCustomer(row: QueuedCustomer): Promise<{ ok: true } | { ok: false; error: string; retry: boolean }> {
  const form = new FormData()
  form.set("id", row.id)
  form.set("at", String(row.at))
  for (const [key, value] of Object.entries(row.fields)) form.set(key, value)
  const photos = (await get<StoredPhoto[]>(`photos:${row.id}`).catch(() => null)) ?? []
  for (const photo of photos) form.append(`photo_${photo.kind}`, photo.blob, `${photo.kind}.jpg`)
  try {
    const response = await fetch("/api/ops/field-customer", { method: "POST", body: form })
    const body = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string }
    if (response.ok && body.ok) return { ok: true }
    // 401 (session expirée) ou 5xx : on réessaiera ; 4xx avec message : refus définitif.
    if (response.status === 401) {
      setAuthRequired(true)
      return { ok: false, error: "Session expirée", retry: true }
    }
    if (response.status >= 500) return { ok: false, error: body.error || "Serveur indisponible", retry: true }
    return { ok: false, error: body.error || "Client refusé", retry: false }
  } catch {
    return { ok: false, error: "Réseau indisponible", retry: true }
  }
}

/* ---------- Erreurs ---------- */

export async function readFailed(): Promise<FailedSale[]> {
  const stored = await get<FailedSale[]>("failed")
  return stored ?? fromMirror<FailedSale>(FAILED_MIRROR)
}

export async function writeFailed(failed: FailedSale[]) {
  mirror(FAILED_MIRROR, failed)
  await put("failed", failed)
}

export async function pendingCount() {
  const [sales, ops, customers] = await Promise.all([readQueue(), readOps(), readCustomers()])
  return sales.length + ops.length + customers.length
}

/* ---------- Synchro ---------- */

type FlushResult = { applied: string[]; failed: FailedSale[]; offline?: boolean; authRequired?: boolean }

const AUTH_FLAG = "amen-ops-auth-required"

/** Session expirée : les opérations restent dans le téléphone jusqu'à la reconnexion. */
export function authRequired() {
  try {
    return localStorage.getItem(AUTH_FLAG) === "1"
  } catch {
    return false
  }
}

function setAuthRequired(value: boolean) {
  try {
    if (value) localStorage.setItem(AUTH_FLAG, "1")
    else localStorage.removeItem(AUTH_FLAG)
  } catch {
    // Mémoire indisponible : le bandeau ne s'affichera pas, la file reste intacte.
  }
}

let running: Promise<FlushResult> | null = null

/** Envoie toute la file (ventes puis visites et encaissements). Un seul envoi à la fois. */
export function flushQueue(): Promise<FlushResult> {
  if (!running) {
    running = doFlush().finally(() => {
      running = null
    })
  }
  return running
}

async function doFlush(): Promise<FlushResult> {
  if (!navigator.onLine) return { applied: [], failed: [], offline: true }

  // 1. Les nouveaux clients d'abord : une vente hors ligne peut porter sur l'un d'eux.
  const customerApplied: string[] = []
  const customerFailed: FailedSale[] = []
  for (const row of await readCustomers()) {
    const result = await sendCustomer(row)
    if (!("error" in result)) customerApplied.push(row.id)
    else if (!result.retry) customerFailed.push({ idempotencyKey: row.id, payload: row, error: result.error, at: Date.now(), kind: "customer" })
    else return { applied: customerApplied, failed: customerFailed, offline: true }
  }
  if (customerApplied.length || customerFailed.length) {
    const handled = new Set([...customerApplied, ...customerFailed.map((item) => item.idempotencyKey)])
    await writeCustomers((await readCustomers()).filter((row) => !handled.has(row.id)))
    for (const id of customerApplied) await put(`photos:${id}`, null)
    if (customerFailed.length) await writeFailed([...(await readFailed()), ...customerFailed])
    notify()
  }

  const [queue, ops] = await Promise.all([readQueue(), readOps()])
  if (!queue.length && !ops.length) return { applied: customerApplied, failed: customerFailed }
  let body: { applied?: string[]; failed?: Array<{ key: string; error: string }> }
  try {
    const response = await fetch("/api/ops/sync", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sales: queue.map((item) => item.payload), ops }),
    })
    // Session expirée ou serveur indisponible : la file reste dans le téléphone.
    if (response.status === 401) {
      setAuthRequired(true)
      notify()
      return { applied: [], failed: [], offline: true, authRequired: true }
    }
    if (!response.ok) return { applied: [], failed: [], offline: true }
    setAuthRequired(false)
    body = await response.json()
  } catch {
    return { applied: [], failed: [], offline: true }
  }
  const done = new Set(body.applied ?? [])
  const errors = new Map((body.failed ?? []).map((item) => [item.key, item.error]))

  const newlyFailed: FailedSale[] = []
  for (const item of queue) {
    const error = errors.get(item.idempotencyKey)
    if (error) newlyFailed.push({ ...item, error, at: Date.now(), kind: "sale" })
  }
  for (const op of ops) {
    const error = errors.get(op.key)
    if (error) newlyFailed.push({ idempotencyKey: op.key, payload: op, error, at: Date.now(), kind: "op" })
  }

  // Relire la file : une vente a pu être ajoutée pendant l'envoi.
  const [queueNow, opsNow, failedNow] = await Promise.all([readQueue(), readOps(), readFailed()])
  await writeQueue(queueNow.filter((item) => !done.has(item.idempotencyKey) && !errors.has(item.idempotencyKey)))
  await writeOps(opsNow.filter((op) => !done.has(op.key) && !errors.has(op.key)))
  await writeFailed([...failedNow.filter((item) => !done.has(item.idempotencyKey) && !errors.has(item.idempotencyKey)), ...newlyFailed])
  notify()
  return { applied: [...customerApplied, ...done], failed: [...customerFailed, ...newlyFailed] }
}

/**
 * Enregistre une visite ou un encaissement : gardé dans le téléphone puis envoyé
 * tout de suite s'il y a du réseau. Renvoie « applied », « queued » ou l'erreur du serveur.
 */
export async function submitOp(op: QueuedOp): Promise<{ state: "applied" | "queued" } | { state: "failed"; error: string }> {
  await enqueueOp(op)
  const result = await flushQueue()
  if (result.applied.includes(op.key)) return { state: "applied" }
  const failed = result.failed.find((item) => item.idempotencyKey === op.key)
  if (failed) return { state: "failed", error: failed.error }
  return { state: "queued" }
}

export async function retryFailed(key: string) {
  const failed = await readFailed()
  const item = failed.find((row) => row.idempotencyKey === key)
  if (!item) return
  await writeFailed(failed.filter((row) => row.idempotencyKey !== key))
  if (item.kind === "op") await enqueueOp(item.payload as QueuedOp)
  else if (item.kind === "customer") {
    const rows = await readCustomers()
    await writeCustomers([...rows.filter((row) => row.id !== key), item.payload as QueuedCustomer])
  } else await enqueueSale({ idempotencyKey: item.idempotencyKey, payload: item.payload })
  return flushQueue()
}

export async function dismissFailed(key: string) {
  const failed = await readFailed()
  await writeFailed(failed.filter((row) => row.idempotencyKey !== key))
  notify()
}

/* ---------- Préparation hors ligne ---------- */

/** Pages du vendeur à garder dans le téléphone. */
export const OFFLINE_PAGES = ["/jour", "/terrain", "/tournees", "/clients", "/sortie"]

/**
 * Demande au service worker de garder les pages du vendeur et leurs fichiers.
 * Renvoie le nombre de pages et de fichiers gardés.
 */
export async function warmOfflinePages(pages: string[] = OFFLINE_PAGES): Promise<{ pages: number; assets: number } | null> {
  if (!("serviceWorker" in navigator)) return null
  const registration = await navigator.serviceWorker.ready.catch(() => null)
  const worker = registration?.active
  if (!worker) return null
  return new Promise((resolve) => {
    const channel = new MessageChannel()
    const timer = window.setTimeout(() => resolve(null), 60_000)
    channel.port1.onmessage = (event) => {
      window.clearTimeout(timer)
      resolve(event.data as { pages: number; assets: number })
    }
    worker.postMessage({ type: "warm", urls: pages }, [channel.port2])
  })
}


/** Préparation hors réseau : date, nombre d'écrans gardés, et « empreinte » de la journée (tournée, chargement). */
export const READY_KEY = "amen-ops-ready"
export type OfflineReady = { at: number; pages: number; assets: number; stamp?: string }

function tunisDay(time: number) {
  return new Date(time + 3_600_000).toISOString().slice(0, 10)
}

export function readReady(): OfflineReady | null {
  try {
    return JSON.parse(localStorage.getItem(READY_KEY) || "null")
  } catch {
    return null
  }
}

/** Prêt aujourd'hui, et pour cette tournée / ce chargement (un nouveau chargement change le stock de la voiture). */
export function isReady(ready: OfflineReady | null, stamp?: string) {
  if (!ready || tunisDay(ready.at) !== tunisDay(Date.now())) return false
  return !stamp || ready.stamp === stamp
}

let preparing: Promise<{ ready: OfflineReady; pack: TourPack; warmed: boolean } | null> | null = null

/**
 * Garde dans le téléphone tout ce qu'il faut pour travailler sans réseau : clients, articles et photos,
 * stock de la voiture, crédits, écrans « Ma journée » et « Vendre ». Un seul lancement à la fois.
 */
export function prepareForOffline(stamp?: string) {
  if (preparing) return preparing
  preparing = (async () => {
    const fresh = await refreshPack()
    if (!fresh) return null
    const warmed = await warmOfflinePages()
    await Promise.all(
      fresh.products
        .filter((product) => product.imageUrl)
        .slice(0, 400)
        .map((product) => fetch(product.imageUrl as string, { mode: "no-cors" }).catch(() => null)),
    )
    const ready: OfflineReady = { at: Date.now(), pages: warmed?.pages ?? 0, assets: warmed?.assets ?? 0, stamp }
    try {
      localStorage.setItem(READY_KEY, JSON.stringify(ready))
    } catch {
      // Sans mémoire : seul l'affichage « prêt » est perdu.
    }
    return { ready, pack: (await readPack()) ?? fresh, warmed: Boolean(warmed) }
  })().finally(() => {
    preparing = null
  })
  return preparing
}
