"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Check, Clock, Loader2, RotateCcw } from "lucide-react"
import { decideAnomalyAction } from "@/app/actions/ops-watch"

/** Boutons d'une anomalie : « C'est justifié » (motif), « Reporter », ou « Réactiver » une décision. */
export function AnomalyActions({ anomalyKey, fingerprint, decided }: { anomalyKey: string; fingerprint: string; decided?: boolean }) {
  const router = useRouter()
  const [mode, setMode] = useState<"idle" | "justify" | "snooze">("idle")
  const [reason, setReason] = useState("")
  const [days, setDays] = useState(7)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  const send = (status: "JUSTIFIEE" | "REPORTEE" | "ANNULEE") =>
    start(async () => {
      setError(null)
      const body = new FormData()
      body.set("key", anomalyKey)
      body.set("fingerprint", fingerprint)
      body.set("status", status)
      body.set("reason", reason)
      body.set("days", String(days))
      const result = await decideAnomalyAction(body)
      if (!result.ok) {
        setError("error" in result ? result.error : "Action impossible")
        return
      }
      setMode("idle")
      setReason("")
      router.refresh()
    })

  const chip = "inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold ring-1 ring-inset disabled:opacity-50"

  if (decided) {
    return (
      <button type="button" disabled={pending} onClick={() => send("ANNULEE")} className={`${chip} text-slate-600 ring-slate-200 hover:bg-slate-50`}>
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />} Réactiver
      </button>
    )
  }

  return (
    <div className="w-full space-y-2 sm:w-auto">
      {mode === "idle" ? (
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setMode("justify")} className={`${chip} text-emerald-700 ring-emerald-200 hover:bg-emerald-50`}>
            <Check className="h-3.5 w-3.5" /> C’est justifié
          </button>
          <button type="button" onClick={() => setMode("snooze")} className={`${chip} text-slate-600 ring-slate-200 hover:bg-slate-50`}>
            <Clock className="h-3.5 w-3.5" /> Reporter
          </button>
        </div>
      ) : mode === "justify" ? (
        <div className="flex flex-col gap-1.5 sm:flex-row">
          <input
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={191}
            autoFocus
            placeholder="Pourquoi ? (remise accordée, versé au bureau…)"
            className="min-h-9 flex-1 rounded-lg border-0 px-2.5 text-sm ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500"
            onKeyDown={(event) => event.key === "Enter" && reason.trim() && send("JUSTIFIEE")}
          />
          <div className="flex gap-1.5">
            <button type="button" disabled={pending || !reason.trim()} onClick={() => send("JUSTIFIEE")} className={`${chip} bg-emerald-600 text-white ring-emerald-600`}>
              {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Valider
            </button>
            <button type="button" onClick={() => setMode("idle")} className={`${chip} text-slate-500 ring-slate-200`}>
              Annuler
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {[3, 7, 15, 30].map((value) => (
            <button key={value} type="button" disabled={pending} onClick={() => setDays(value)} className={`${chip} ${days === value ? "bg-violet-600 text-white ring-violet-600" : "text-slate-600 ring-slate-200"}`}>
              {value} j
            </button>
          ))}
          <button type="button" disabled={pending} onClick={() => send("REPORTEE")} className={`${chip} bg-slate-900 text-white ring-slate-900`}>
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Clock className="h-3.5 w-3.5" />} Reporter
          </button>
          <button type="button" onClick={() => setMode("idle")} className={`${chip} text-slate-500 ring-slate-200`}>
            Annuler
          </button>
        </div>
      )}
      {error ? <p className="text-xs font-semibold text-rose-700">{error}</p> : null}
    </div>
  )
}
