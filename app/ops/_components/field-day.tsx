"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { Banknote, CheckCircle2, CloudOff, Download, Loader2, MapPin, Phone, ShoppingCart, UserPlus, Users, Wifi } from "lucide-react"
import type { TourPack } from "@/lib/ops/tour-pack"
import { openAfterPending, type FieldPayMethod, type PaymentOp, type VisitOutcome } from "@/lib/ops/field-ops"
import { customerType } from "@/lib/ops/customer-types"
import { CUSTOMER_TYPE_ICONS } from "./customer-type"
import { CustomerPicker, type PickerCustomer, type PickerPlace } from "./customer-picker"
import { NewCustomerSheet } from "./customer-new"
import {
  QUEUE_EVENT,
  readCustomers,
  readOps,
  readPack,
  readQueue,
  refreshPack,
  savePack,
  submitOp,
  isReady,
  prepareForOffline,
  readReady,
  type QueuedOp,
} from "./offline-store"
import { getPosition, newId, tnd, usePosition } from "./field-utils"
import { distanceTo } from "./customer-picker"
import { customerHealth, HEALTH_COLORS } from "@/lib/ops/customer-health"
import { formatDistance } from "@/lib/ops/live"

const OUTCOMES: Array<{ value: VisitOutcome; label: string; tone: "primary" | "neutral" | "ghost" }> = [
  { value: "ORDER", label: "Commande", tone: "primary" },
  { value: "NOSALE", label: "Sans vente", tone: "neutral" },
  { value: "CLOSED", label: "Fermé", tone: "neutral" },
  { value: "SKIPPED", label: "Pas passé", tone: "ghost" },
]
const OUTCOME_LABEL: Record<string, string> = {
  SALE: "Vente",
  ORDER: "Commande",
  COLLECTION: "Encaissement",
  NOSALE: "Sans vente",
  CLOSED: "Fermé",
  SKIPPED: "Pas passé",
}
const METHODS: Array<{ value: FieldPayMethod; label: string }> = [
  { value: "CASH", label: "Espèces" },
  { value: "CHECK", label: "Chèque" },
  { value: "TRAITE", label: "Traite" },
  { value: "TRANSFER", label: "Virement" },
]
type Ready = { at: number; pages: number; assets: number; stamp?: string }
type Row = { customer: PickerCustomer; stopId: string | null; reason: string | null; serverStatus: string | null; serverOutcome: string | null }

function sameTunisDay(a: number, b: number) {
  const day = (time: number) => new Date(time + 3_600_000).toISOString().slice(0, 10)
  return day(a) === day(b)
}

function timeLabel(time: number) {
  return new Date(time).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
}

/**
 * La journée du vendeur, utilisable sans réseau : clients à voir, ce qu'ils doivent,
 * pointage du passage (avec GPS et heure réelle) et encaissement des crédits.
 * Tout est gardé dans le téléphone puis envoyé au retour du réseau.
 */
export function FieldDay({
  initialPack,
  terrainHref,
  autoPrepare = false,
  sellOpen = true,
  stamp,
}: {
  initialPack: TourPack
  terrainHref: string
  /** Tournée démarrée : le téléphone se prépare tout seul pour les zones sans réseau (une fois par jour). */
  autoPrepare?: boolean
  /** Vente ouverte (tournée démarrée) : sinon le bouton « Vendre » renvoie au démarrage. */
  sellOpen?: boolean
  /** Empreinte de la journée (tournée, chargement reçu) : la préparation se refait quand elle change. */
  stamp?: string
}) {
  const position = usePosition(true)
  const [pack, setPack] = useState<TourPack>(initialPack)
  const [ops, setOps] = useState<QueuedOp[]>([])
  const [queuedSaleCustomers, setQueuedSaleCustomers] = useState<Set<string>>(new Set())
  const [pendingCustomers, setPendingCustomers] = useState(0)
  const [online, setOnline] = useState(true)
  const [ready, setReady] = useState<Ready | null>(null)
  const [preparing, setPreparing] = useState(false)
  const [prepareMsg, setPrepareMsg] = useState<string | null>(null)
  const [openRow, setOpenRow] = useState<{ id: string; panel: "visit" | "pay" } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [flash, setFlash] = useState<Record<string, string>>({})
  const [searching, setSearching] = useState(false)
  const [extra, setExtra] = useState<string[]>([])
  const [adding, setAdding] = useState<Partial<PickerPlace & { name: string }> | null>(null)

  const reloadQueues = useCallback(async () => {
    const [opsNow, sales, customers] = await Promise.all([readOps(), readQueue(), readCustomers()])
    setOps(opsNow)
    setPendingCustomers(customers.length)
    setQueuedSaleCustomers(
      new Set(
        sales
          .map((item) => (item.payload as { customerId?: string | null } | null)?.customerId)
          .filter((id): id is string => Boolean(id)),
      ),
    )
  }, [])

  useEffect(() => {
    setOnline(navigator.onLine)
    const stored = readReady()
    setReady(stored)
    // Tournée démarrée ou chargement reçu, et téléphone pas encore prêt pour cela : préparation automatique.
    if (autoPrepare && navigator.onLine && !isReady(stored, stamp)) {
      window.setTimeout(() => {
        prepare().catch(() => undefined)
      }, 800)
    }
    // Hors ligne : la page vient du téléphone, ses données aussi.
    readPack()
      .then((stored) => {
        if (!navigator.onLine && stored) setPack(stored)
        else savePack(initialPack).then(() => readPack().then((merged) => merged && setPack(merged)))
      })
      .catch(() => undefined)
    reloadQueues()
    const mark = () => setOnline(navigator.onLine)
    const onQueue = () => {
      reloadQueues()
      readPack().then((stored) => stored && setPack(stored))
    }
    window.addEventListener("online", mark)
    window.addEventListener("offline", mark)
    window.addEventListener(QUEUE_EVENT, onQueue)
    return () => {
      window.removeEventListener("online", mark)
      window.removeEventListener("offline", mark)
      window.removeEventListener(QUEUE_EVENT, onQueue)
    }
  }, [initialPack, reloadQueues])

  const customersById = useMemo(() => new Map(pack.customers.map((customer) => [customer.id, customer])), [pack.customers])
  const pendingPayments = ops.filter((op): op is PaymentOp => op.kind === "PAYMENT")
  const today = new Date(Date.now() + 3_600_000).toISOString().slice(0, 10)

  const debtsByCustomer = useMemo(() => {
    const map = new Map<string, Array<NonNullable<TourPack["debts"]>[number] & { open: number }>>()
    for (const doc of pack.debts ?? []) {
      const open = openAfterPending({ id: doc.documentId, totalMillimes: doc.totalMillimes, paidMillimes: doc.paidMillimes }, pendingPayments, today)
      if (open <= 0) continue
      const list = map.get(doc.customerId) ?? []
      list.push({ ...doc, open })
      map.set(doc.customerId, list)
    }
    return map
  }, [pack.debts, pendingPayments, today])
  const openByCustomer = useMemo(
    () => new Map([...debtsByCustomer.entries()].map(([id, docs]) => [id, docs.reduce((sum, doc) => sum + doc.open, 0)])),
    [debtsByCustomer],
  )

  // Liste du jour : la tournée si elle existe, sinon les clients dus selon leur rythme.
  const rows: Row[] = useMemo(() => {
    const list: Row[] = []
    const seen = new Set<string>()
    // D'abord les visites proposées par la direction (les prioritaires en premier).
    for (const plan of pack.day?.planned ?? []) {
      const customer = customersById.get(plan.customerId)
      if (!customer || seen.has(customer.id)) continue
      seen.add(customer.id)
      list.push({ customer, stopId: null, reason: `${plan.priority === "haute" ? "★ Prioritaire (direction)" : "Proposé par la direction"}${plan.note ? ` : ${plan.note}` : ""}`, serverStatus: null, serverOutcome: null })
    }
    for (const stop of pack.day?.stops ?? []) {
      const customer = stop.customerId ? customersById.get(stop.customerId) : undefined
      if (!customer || seen.has(customer.id)) continue
      seen.add(customer.id)
      list.push({ customer, stopId: stop.id, reason: stop.note, serverStatus: stop.status, serverOutcome: stop.outcome })
    }
    if (list.length === (pack.day?.planned ?? []).filter((plan) => customersById.has(plan.customerId)).length) {
      for (const due of pack.day?.due ?? []) {
        const customer = customersById.get(due.customerId)
        if (!customer || seen.has(customer.id)) continue
        seen.add(customer.id)
        list.push({ customer, stopId: null, reason: due.reason, serverStatus: null, serverOutcome: null })
      }
    }
    for (const id of extra) {
      const customer = customersById.get(id)
      if (!customer || seen.has(id)) continue
      seen.add(id)
      list.push({ customer, stopId: null, reason: "Ajouté aujourd’hui", serverStatus: null, serverOutcome: null })
    }
    return list
  }, [pack.day, customersById, extra])
  // Du plus proche au plus loin (les prioritaires de la direction gardent la tête), les clients déjà vus en bas.
  const distanceOf = (row: Row) => distanceTo(position, row.customer) ?? Number.POSITIVE_INFINITY
  const healthOf = (row: Row) =>
    customerHealth({
      saleStatus: row.customer.saleStatus,
      alertNote: row.customer.alertNote,
      creditLimitMillimes: row.customer.creditLimitMillimes,
      paymentDays: row.customer.paymentDays,
      debts: (pack.debts ?? []).filter((debt) => debt.customerId === row.customer.id),
    })

  function localVisit(row: Row) {
    const op = [...ops].reverse().find((item) => item.kind === "VISIT" && (item.customerId === row.customer.id || (row.stopId && item.stopId === row.stopId)))
    if (op && op.kind === "VISIT") return { outcome: op.outcome, pending: true }
    if (queuedSaleCustomers.has(row.customer.id)) return { outcome: "SALE", pending: true }
    if (row.serverStatus === "VISITED" || row.serverStatus === "SKIPPED") return { outcome: row.serverOutcome || "NOSALE", pending: false }
    return null
  }

  const done = rows.filter((row) => localVisit(row)).length
  const readyToday = isReady(ready, stamp) && sameTunisDay(pack.savedAt, Date.now())

  async function prepare() {
    setPreparing(true)
    setPrepareMsg(null)
    const result = await prepareForOffline(stamp)
    setPreparing(false)
    if (!result) {
      setPrepareMsg("Pas de réseau ou session expirée : les données n’ont pas pu être mises à jour.")
      return
    }
    setPack(result.pack)
    setReady(result.ready)
    setPrepareMsg(
      result.warmed
        ? `Prêt : ${result.ready.pages} écran(s) et ${result.pack.customers.length} clients gardés dans le téléphone.`
        : "Données gardées. Ouvrez une fois « Vendre » et « Ma journée » pour garder les écrans.",
    )
  }

  async function record(row: Row, op: QueuedOp) {
    setBusy(row.customer.id)
    const result = await submitOp(op)
    setBusy(null)
    setOpenRow(null)
    const message =
      "error" in result
        ? `Refusé : ${result.error}`
        : result.state === "applied"
          ? "Enregistré"
          : "Gardé dans le téléphone · envoi au retour du réseau"
    setFlash((current) => ({ ...current, [row.customer.id]: message }))
    await reloadQueues()
    if (result.state === "applied") {
      const fresh = await refreshPack()
      if (fresh) setPack((await readPack()) ?? fresh)
    }
  }

  async function visit(row: Row, outcome: VisitOutcome) {
    setBusy(row.customer.id)
    const position = await getPosition(7000)
    await record(row, {
      kind: "VISIT",
      key: newId("v"),
      at: Date.now(),
      stopId: row.stopId,
      customerId: row.customer.id,
      outcome,
      lat: position?.lat ?? null,
      lng: position?.lng ?? null,
    })
  }

  function pickExtra(customer: PickerCustomer) {
    setExtra((current) => (current.includes(customer.id) ? current : [...current, customer.id]))
    setSearching(false)
    setOpenRow({ id: customer.id, panel: "visit" })
  }

  return (
    <div className="space-y-4">
      {/* Préparation hors ligne */}
      <div
        className={`rounded-3xl p-4 ring-1 sm:p-5 ${readyToday ? "bg-emerald-50/70 ring-emerald-100" : "bg-amber-50/70 ring-amber-100"}`}
      >
        <div className="flex flex-wrap items-start gap-3">
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${readyToday ? "bg-emerald-500 text-white" : "bg-amber-500 text-white"}`}>
            {readyToday ? <CheckCircle2 className="h-6 w-6" /> : <CloudOff className="h-6 w-6" />}
          </span>
          <div className="min-w-0 flex-1 basis-[calc(100%-3.5rem)] sm:basis-0">
            <p className="font-semibold text-slate-900">{readyToday ? "Prêt pour les zones sans réseau" : "Préparez la tournée avant de partir"}</p>
            <p className="text-sm text-slate-600">
              {pack.customers.length} clients · {pack.products.length} articles · {(pack.debts ?? []).length} crédit(s) ouvert(s) · mis à jour à{" "}
              {timeLabel(pack.savedAt)}
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold">
              {online ? <Wifi className="h-3.5 w-3.5 text-emerald-600" /> : <CloudOff className="h-3.5 w-3.5 text-amber-600" />}
              <span className={online ? "text-emerald-700" : "text-amber-700"}>{online ? "En ligne" : "Hors ligne — tout est gardé dans le téléphone"}</span>
              {ops.length + queuedSaleCustomers.size + pendingCustomers > 0 ? (
                <span className="text-slate-500">· {ops.length + pendingCustomers} opération(s) en attente</span>
              ) : null}
            </p>
          </div>
          <button
            type="button"
            onClick={prepare}
            disabled={preparing || !online}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-slate-800 ring-1 ring-inset ring-slate-200 hover:ring-violet-300 disabled:opacity-50 sm:w-auto"
          >
            {preparing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {readyToday ? "Mettre à jour" : "Préparer ma tournée"}
          </button>
        </div>
        {prepareMsg ? <p className="mt-3 text-sm text-slate-700">{prepareMsg}</p> : null}
      </div>

      {/* Clients du jour */}
      <div id="clients" className="scroll-mt-24 overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-900/[0.06]">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5">
          <div>
            <h2 className="text-[15px] font-semibold text-slate-900">{pack.day?.stops.length ? "Ma tournée" : "À passer aujourd’hui"}</h2>
            <p className="text-sm text-slate-500">
              {done}/{rows.length} passage(s) · pointez chaque client, même sans vente.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSearching((value) => !value)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white px-3 text-sm font-semibold text-slate-700 ring-1 ring-inset ring-slate-200 hover:ring-violet-300"
            >
              <Users className="h-4 w-4" /> Autre client
            </button>
            <button
              type="button"
              onClick={() => setAdding({})}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-violet-600 px-3 text-sm font-semibold text-white hover:bg-violet-700"
            >
              <UserPlus className="h-4 w-4" /> Nouveau
            </button>
          </div>
        </div>

        {searching ? (
          <div className="mx-5 mt-4 rounded-2xl bg-slate-50 p-3">
            <CustomerPicker
              customers={pack.customers}
              zones={pack.zones ?? []}
              openByCustomer={openByCustomer}
              onSelect={pickExtra}
              onAdd={(prefill) => {
                setSearching(false)
                setAdding(prefill)
              }}
              autoFocus
              limit={25}
            />
          </div>
        ) : null}

        {position ? <p className="px-5 pt-2 text-xs text-slate-500">📍 Classés du plus proche au plus loin.</p> : null}
        {rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">Aucun client prévu aujourd’hui. Utilisez « Autre client » pour pointer un passage.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
            {[...rows]
              .map((row, index) => ({ row, index, seen: Boolean(localVisit(row)), first: Boolean(row.reason?.startsWith("★")) }))
              .sort((a, b) => Number(a.seen) - Number(b.seen) || Number(b.first) - Number(a.first) || (position ? distanceOf(a.row) - distanceOf(b.row) : 0) || a.index - b.index)
              .map(({ row }) => row)
              .map((row) => {
              const { customer } = row
              const meters = distanceTo(position, customer)
              const health = healthOf(row)
              const info = customerType(customer.category)
              const Icon = CUSTOMER_TYPE_ICONS[info.icon]
              const status = localVisit(row)
              const debts = debtsByCustomer.get(customer.id) ?? []
              const owed = openByCustomer.get(customer.id) ?? 0
              const isOpen = openRow?.id === customer.id
              return (
                <li key={customer.id} className={status ? "bg-slate-50/60" : ""}>
                  <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{ background: status ? "#94a3b8" : info.color }}
                    >
                      {status ? <CheckCircle2 className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-900">
                        {customer.name}
                        {customer.nickname ? <span className="font-normal text-slate-500"> « {customer.nickname} »</span> : null}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {[customer.delegation || customer.city, row.reason].filter(Boolean).join(" · ") || info.label}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {status ? (
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${status.pending ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                            {OUTCOME_LABEL[status.outcome] || "Passé"}
                            {status.pending ? " · à envoyer" : ""}
                          </span>
                        ) : null}
                        {owed > 0 ? <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">Doit {tnd(owed)}</span> : null}
                        {meters != null ? (
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${meters <= 300 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{formatDistance(meters)}</span>
                        ) : null}
                        {health.level !== "ok" && health.level !== "warn" ? (
                          <span className="rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: HEALTH_COLORS[health.level] }}>
                            {health.title}
                          </span>
                        ) : null}
                      </div>
                      {health.level !== "ok" && health.lines.length ? (
                        <p className="mt-1 text-xs font-medium" style={{ color: HEALTH_COLORS[health.level] }}>
                          ⚠ {health.lines.join(" ")}
                        </p>
                      ) : null}
                      {flash[customer.id] ? <p className="mt-1 text-xs font-medium text-slate-600">{flash[customer.id]}</p> : null}
                    </div>
                    {customer.phone ? (
                      <a
                        href={`tel:${customer.phone}`}
                        className="hidden h-10 w-10 items-center justify-center rounded-xl text-slate-500 ring-1 ring-inset ring-slate-200 hover:bg-slate-50 sm:flex"
                        aria-label={`Appeler ${customer.name}`}
                      >
                        <Phone className="h-4 w-4" />
                      </a>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-1.5 px-4 pb-3.5 sm:px-5 sm:pl-[4.75rem]">
                    {health.allowed === "NONE" ? (
                      <span className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 text-sm font-semibold text-slate-500">
                        <ShoppingCart className="h-4 w-4" /> Vente bloquée
                      </span>
                    ) : sellOpen ? (
                      <Link
                        href={`${terrainHref}?client=${customer.id}`}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 text-sm font-semibold text-white hover:bg-violet-700"
                      >
                        <ShoppingCart className="h-4 w-4" /> Vendre
                      </Link>
                    ) : (
                      <a href="#demarrer" className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 text-sm font-semibold text-slate-600">
                        <ShoppingCart className="h-4 w-4" /> Démarrez la tournée pour vendre
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setOpenRow(isOpen && openRow?.panel === "visit" ? null : { id: customer.id, panel: "visit" })}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white px-3.5 text-sm font-semibold text-slate-700 ring-1 ring-inset ring-slate-200 hover:ring-violet-300"
                    >
                      <MapPin className="h-4 w-4" /> Pointer
                    </button>
                    {owed > 0 ? (
                      <button
                        type="button"
                        onClick={() => setOpenRow(isOpen && openRow?.panel === "pay" ? null : { id: customer.id, panel: "pay" })}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white px-3.5 text-sm font-semibold text-slate-700 ring-1 ring-inset ring-slate-200 hover:ring-violet-300"
                      >
                        <Banknote className="h-4 w-4" /> Encaisser
                      </button>
                    ) : null}
                    {customer.phone ? (
                      <a
                        href={`tel:${customer.phone}`}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100 sm:hidden"
                      >
                        <Phone className="h-4 w-4" /> Appeler
                      </a>
                    ) : null}
                  </div>

                  {isOpen && openRow?.panel === "visit" ? (
                    <div className="mx-4 mb-4 rounded-2xl bg-slate-50 p-3 sm:mx-5 sm:ml-[4.75rem]">
                      <p className="text-xs font-semibold text-slate-600">Résultat du passage (position GPS prise automatiquement)</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {OUTCOMES.map((item) => (
                          <button
                            key={item.value}
                            type="button"
                            disabled={busy === customer.id}
                            onClick={() => visit(row, item.value)}
                            className={`inline-flex min-h-10 items-center rounded-xl px-3.5 text-sm font-semibold disabled:opacity-50 ${
                              item.tone === "primary"
                                ? "bg-violet-600 text-white"
                                : item.tone === "neutral"
                                  ? "bg-white text-slate-700 ring-1 ring-inset ring-slate-200"
                                  : "text-slate-500 hover:bg-white"
                            }`}
                          >
                            {busy === customer.id ? <Loader2 className="h-4 w-4 animate-spin" /> : item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {isOpen && openRow?.panel === "pay" ? (
                    <PaymentPanel
                      debts={debts}
                      busy={busy === customer.id}
                      onSubmit={(input) =>
                        record(row, { kind: "PAYMENT", key: newId("p"), at: Date.now(), customerId: customer.id, ...input })
                      }
                    />
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {adding ? (
        <NewCustomerSheet
          zones={pack.zones ?? []}
          knownDelegations={pack.customers.map((customer) => customer.delegation)}
          prefill={adding}
          onClose={() => setAdding(null)}
          onCreated={(customer) => {
            setAdding(null)
            setPack((current) =>
              current.customers.some((row) => row.id === customer.id) ? current : { ...current, customers: [...current.customers, customer] },
            )
            setExtra((current) => [...current, customer.id])
            setFlash((current) => ({ ...current, [customer.id]: "Client ajouté · dossier à compléter par l’administration" }))
          }}
        />
      ) : null}
    </div>
  )
}

function PaymentPanel({
  debts,
  busy,
  onSubmit,
}: {
  debts: Array<NonNullable<TourPack["debts"]>[number] & { open: number }>
  busy: boolean
  onSubmit: (input: Omit<PaymentOp, "kind" | "key" | "at" | "customerId">) => void
}) {
  const [documentId, setDocumentId] = useState(debts[0]?.documentId ?? "")
  const doc = debts.find((row) => row.documentId === documentId) ?? debts[0]
  const [amount, setAmount] = useState(doc ? (doc.open / 1000).toFixed(3) : "")
  const [method, setMethod] = useState<FieldPayMethod>("CASH")
  const [reference, setReference] = useState("")
  const [dueDate, setDueDate] = useState("")
  const [error, setError] = useState<string | null>(null)
  const field =
    "block min-h-11 w-full rounded-xl border-0 bg-white px-3 text-[15px] text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500"

  if (!doc) return null

  function submit() {
    const millimes = Math.round(Number(amount.replace(",", ".")) * 1000)
    if (!Number.isFinite(millimes) || millimes <= 0) return setError("Montant invalide")
    if (millimes > doc.open) return setError(`Le reste dû est ${tnd(doc.open, 3)}`)
    if ((method === "CHECK" || method === "TRAITE") && !reference.trim()) return setError("Numéro du chèque ou de la traite obligatoire")
    setError(null)
    onSubmit({ documentId: doc.documentId, amountMillimes: millimes, method, reference: reference.trim() || null, dueDate: dueDate || null })
  }

  return (
    <div className="mx-4 mb-4 space-y-3 rounded-2xl bg-slate-50 p-3 sm:mx-5 sm:ml-[4.75rem]">
      {debts.length > 1 ? (
        <select
          value={doc.documentId}
          onChange={(event) => {
            setDocumentId(event.target.value)
            const next = debts.find((row) => row.documentId === event.target.value)
            if (next) setAmount((next.open / 1000).toFixed(3))
          }}
          className={field}
        >
          {debts.map((row) => (
            <option key={row.documentId} value={row.documentId}>
              {row.number} · reste {tnd(row.open, 3)} · {new Date(row.createdAt).toLocaleDateString("fr-FR")}
            </option>
          ))}
        </select>
      ) : (
        <p className="text-sm text-slate-700">
          {doc.number} · reste <span className="font-semibold">{tnd(doc.open, 3)}</span>
        </p>
      )}
      <div className="flex flex-wrap gap-1.5">
        {METHODS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setMethod(item.value)}
            className={`min-h-10 rounded-xl px-3.5 text-sm font-semibold ${method === item.value ? "bg-violet-600 text-white" : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200"}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="space-y-1">
          <span className="text-xs font-semibold text-slate-600">Montant (TND)</span>
          <input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" className={field} />
        </label>
        {method === "CHECK" || method === "TRAITE" ? (
          <>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-slate-600">N° {method === "CHECK" ? "chèque" : "traite"}</span>
              <input value={reference} onChange={(event) => setReference(event.target.value)} className={field} />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold text-slate-600">Date d’encaissement</span>
              <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className={field} />
            </label>
          </>
        ) : null}
      </div>
      {error ? <p className="text-sm font-medium text-rose-700">{error}</p> : null}
      <button
        type="button"
        disabled={busy}
        onClick={submit}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Banknote className="h-4 w-4" />} Enregistrer l’encaissement
      </button>
    </div>
  )
}
