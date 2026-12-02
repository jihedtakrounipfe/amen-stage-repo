"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { VisitOutcome } from "@/lib/ops/field-ops"
import { submitOp } from "./offline-store"
import { getPosition, newId } from "./field-utils"

const OUTCOMES: ReadonlyArray<{ value: VisitOutcome; label: string; tone: "primary" | "neutral" | "ghost" }> = [
  { value: "SALE", label: "Vente", tone: "primary" },
  { value: "ORDER", label: "Commande", tone: "primary" },
  { value: "COLLECTION", label: "Encaissement", tone: "primary" },
  { value: "NOSALE", label: "Sans vente", tone: "neutral" },
  { value: "CLOSED", label: "Fermé", tone: "neutral" },
  { value: "SKIPPED", label: "Sauté", tone: "ghost" },
]

/**
 * Pointage d'un passage : position GPS et heure réelles. Sans réseau, le pointage
 * est gardé dans le téléphone et envoyé au retour du réseau.
 */
export function CheckInButtons({ stopId }: { stopId: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [msg, setMsg] = useState<string | null>(null)

  function run(outcome: VisitOutcome) {
    startTransition(async () => {
      const position = await getPosition(6000)
      const result = await submitOp({
        kind: "VISIT",
        key: newId("v"),
        at: Date.now(),
        stopId,
        outcome,
        lat: position?.lat ?? null,
        lng: position?.lng ?? null,
      })
      if ("error" in result) {
        setMsg(result.error)
        return
      }
      if (result.state === "queued") {
        setMsg("Gardé dans le téléphone · envoi au retour du réseau")
        return
      }
      setMsg(position ? "Passage enregistré" : "Passage enregistré sans GPS")
      router.refresh()
    })
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-1.5">
        {OUTCOMES.map((item) => (
          <button
            key={item.value}
            type="button"
            disabled={pending}
            onClick={() => run(item.value)}
            className={`inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-semibold transition disabled:opacity-50 ${
              item.tone === "primary"
                ? "bg-violet-600 text-white hover:bg-violet-700"
                : item.tone === "neutral"
                  ? "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"
                  : "text-slate-500 hover:bg-slate-100"
            }`}
          >
            {pending ? "…" : item.label}
          </button>
        ))}
      </div>
      {msg ? <p className="text-xs font-medium text-slate-500">{msg}</p> : null}
    </div>
  )
}
