"use client"

import { useEffect, useState } from "react"
import {
  QUEUE_EVENT,
  authRequired,
  dismissFailed,
  flushQueue,
  pendingCount,
  readFailed,
  refreshPack,
  retryFailed,
  type FailedSale,
} from "./offline-store"

function describe(item: FailedSale) {
  const payload = item.payload as { kind?: string; amountMillimes?: number } | undefined
  if (item.kind === "op" && payload?.kind === "PAYMENT") return `Encaissement de ${((payload.amountMillimes ?? 0) / 1000).toFixed(3)} TND`
  if (item.kind === "op") return "Passage chez un client"
  if (item.kind === "customer") return `Nouveau client « ${(item.payload as { fields?: { name?: string } } | undefined)?.fields?.name ?? ""} »`
  return "Vente"
}

/** Bandeau de synchro : visible hors ligne, ou quand des opérations attendent ou ont échoué. */
export function OfflineBridge() {
  const [pending, setPending] = useState(0)
  const [failed, setFailed] = useState<FailedSale[]>([])
  const [online, setOnline] = useState(true)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [needsLogin, setNeedsLogin] = useState(false)

  async function refresh() {
    const [count, fails] = await Promise.all([pendingCount(), readFailed()])
    setPending(count)
    setFailed(fails)
    setNeedsLogin(count > 0 && authRequired())
  }

  async function sync() {
    setBusy(true)
    try {
      const result = await flushQueue()
      if (result.applied.length) await refreshPack()
    } finally {
      setBusy(false)
      refresh()
    }
  }

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/ops-sw", { scope: "/" }).catch(() => undefined)
    }
    const onOnline = () => {
      setOnline(true)
      sync()
    }
    const onOffline = () => setOnline(false)
    const onQueue = () => refresh()
    setOnline(navigator.onLine)
    window.addEventListener("online", onOnline)
    window.addEventListener("offline", onOffline)
    window.addEventListener(QUEUE_EVENT, onQueue)
    refresh()
    if (navigator.onLine) sync()
    // Réessayer régulièrement : « online » ne se déclenche pas toujours quand le réseau revient faiblement.
    const timer = window.setInterval(() => {
      if (navigator.onLine) flushQueue().then((result) => (result.applied.length ? refreshPack() : null)).finally(refresh)
    }, 60_000)
    return () => {
      window.removeEventListener("online", onOnline)
      window.removeEventListener("offline", onOffline)
      window.removeEventListener(QUEUE_EVENT, onQueue)
      window.clearInterval(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (needsLogin && online) {
    const back = typeof window !== "undefined" ? window.location.pathname : "/jour"
    return (
      <div className="ops-chrome fixed bottom-24 right-3 z-40 w-[min(calc(100%-1.5rem),22rem)] rounded-2xl bg-amber-600 p-4 text-white shadow-xl sm:bottom-4">
        <p className="text-sm font-semibold">Session expirée</p>
        <p className="mt-1 text-xs leading-5 text-white/90">
          {pending} opération(s) sont gardées dans le téléphone. Reconnectez-vous pour les envoyer : rien n’est perdu.
        </p>
        <a
          href={`/login?callbackUrl=${encodeURIComponent(back)}`}
          className="mt-3 inline-flex min-h-10 items-center rounded-xl bg-white px-4 text-sm font-semibold text-amber-700"
        >
          Se reconnecter
        </a>
      </div>
    )
  }

  if (!pending && !failed.length && online) return null

  const label = !online
    ? pending
      ? `Hors ligne · ${pending} en attente`
      : "Hors ligne"
    : failed.length
      ? `${failed.length} opération(s) refusée(s)`
      : `${pending} en attente d’envoi`

  return (
    <div className="ops-chrome fixed bottom-24 right-3 z-40 w-[min(calc(100%-1.5rem),20rem)] sm:bottom-4">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={`flex w-full items-center gap-2 rounded-2xl px-4 py-3 text-left text-sm font-semibold shadow-lg ${
          failed.length ? "bg-amber-600 text-white" : online ? "bg-slate-900 text-white" : "bg-violet-600 text-white"
        }`}
      >
        <span className={`h-2 w-2 shrink-0 rounded-full ${online ? "bg-emerald-400" : "bg-amber-300"}`} />
        <span className="flex-1">{label}</span>
        <span className="text-xs opacity-70">{open ? "Fermer" : "Détails"}</span>
      </button>
      {open ? (
        <div className="mt-2 max-h-72 overflow-auto rounded-2xl border border-slate-200 bg-white p-3 text-sm shadow-xl">
          <p className="font-semibold text-slate-900">Synchronisation</p>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            {online
              ? "Réseau disponible : les ventes, passages et encaissements partent automatiquement."
              : "Pas de réseau : tout reste dans le téléphone et part tout seul au retour du réseau. Ne videz pas les données du navigateur."}
          </p>
          {pending ? <p className="mt-2 text-xs font-semibold text-slate-700">{pending} opération(s) en attente</p> : null}
          {failed.map((item) => (
            <div key={item.idempotencyKey} className="mt-3 rounded-xl bg-amber-50 p-2.5">
              <p className="text-xs font-semibold text-amber-900">{describe(item)} refusé(e)</p>
              <p className="mt-0.5 text-xs text-amber-800">{item.error}</p>
              <div className="mt-2 flex gap-3">
                <button type="button" className="text-xs font-semibold text-amber-900 underline" onClick={() => retryFailed(item.idempotencyKey).then(refresh)}>
                  Réessayer
                </button>
                <button type="button" className="text-xs text-amber-800" onClick={() => {
                    // Une vente ignorée disparaît pour de bon alors que la marchandise est peut-être partie.
                    if (
                      item.kind === "sale" &&
                      !window.confirm("Ignorer cette vente l’efface du téléphone : elle ne sera jamais enregistrée. Si la marchandise a été livrée, appelez plutôt le bureau. Effacer quand même ?")
                    )
                      return
                    dismissFailed(item.idempotencyKey).then(refresh)
                  }}>
                  Ignorer
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            disabled={busy || !online}
            className="mt-3 w-full rounded-xl bg-violet-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
            onClick={sync}
          >
            {busy ? "Envoi…" : "Synchroniser maintenant"}
          </button>
        </div>
      ) : null}
    </div>
  )
}
