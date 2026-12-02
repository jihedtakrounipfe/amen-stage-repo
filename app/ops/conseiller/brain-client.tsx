"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2, Send, Sparkles } from "lucide-react"
import { SearchSelect, type SearchOption } from "../_components/search-select"

const WAIT = [
  "Lecture des ventes, achats et stocks…",
  "Calcul des tendances et des couvertures…",
  "Analyse par voiture et par client…",
  "Rédaction des recommandations…",
]

function useWaiting(active: boolean) {
  const [step, setStep] = useState(0)
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (!active) {
      setStep(0)
      setSeconds(0)
      return
    }
    const timer = window.setInterval(() => {
      setSeconds((value) => value + 1)
      setStep((value) => Math.min(WAIT.length - 1, value + (Math.random() < 0.08 ? 1 : 0)))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [active])
  return { text: WAIT[step], seconds }
}

async function post(body: unknown) {
  const response = await fetch("/api/ops/brain", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
  const data = (await response.json().catch(() => ({ ok: false, error: "Réponse illisible (délai dépassé ?)" }))) as { ok: boolean; id?: string; error?: string }
  if (!data.ok) throw new Error(data.error || "Analyse impossible")
  return data.id as string
}

/** Bouton « Lancer l'analyse », avec une consigne facultative. */
export function BrainRun({ kind, label, baseHref }: { kind: "CALENDRIER" | "ACHATS" | "STRATEGIE" | "ALERTES" | "TRESORERIE"; label: string; baseHref: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState("")
  const [withNote, setWithNote] = useState(false)
  const waiting = useWaiting(busy)

  const run = async () => {
    setBusy(true)
    setError(null)
    try {
      const id = await post({ kind, note: withNote ? note : "" })
      router.push(`${baseHref}&r=${id}`)
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Analyse impossible")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={run}
          disabled={busy}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-violet-700 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {busy ? "Analyse en cours…" : label}
        </button>
        {!busy ? (
          <button type="button" onClick={() => setWithNote((value) => !value)} className="text-xs font-semibold text-violet-700 hover:underline">
            {withNote ? "Sans consigne" : "Ajouter une consigne"}
          </button>
        ) : (
          <span className="text-xs text-slate-500">
            {waiting.text} {waiting.seconds}s — une à trois minutes
          </span>
        )}
      </div>
      {withNote && !busy ? (
        <input
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={500}
          className="block min-h-10 w-full rounded-xl border-0 bg-white px-3 text-sm ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500"
          placeholder="Ex. : Ramadan dans 3 semaines, la voiture 2 est en panne jeudi, budget achats 40 000 TND…"
        />
      ) : null}
      {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
    </div>
  )
}

const IDEAS = [
  "Que dis-tu de cet article ? Faut-il le garder, le pousser ou l’arrêter ?",
  "Quels clients relancer cette semaine, et avec quelle offre ?",
  "Quel fournisseur me met le plus en risque ?",
  "Comment préparer le Ramadan côté achats et tournées ?",
  "Quelle voiture sous-performe et pourquoi ?",
  "Où est-ce que je perds de la marge ?",
  "Y a-t-il des anomalies de stock ou de facturation à traiter ?",
  "Comment va évoluer ma trésorerie dans les 3 prochains mois ?",
  "Que penses-tu de ce vendeur ?",
]

/** Question libre à l'IA, avec un article, un fournisseur, un client ou une voiture en ligne de mire. */
export function BrainAsk({
  baseHref,
  products,
  suppliers,
  customers,
  vans,
  sellers,
}: {
  baseHref: string
  products: SearchOption[]
  suppliers: SearchOption[]
  customers: SearchOption[]
  vans: SearchOption[]
  sellers: SearchOption[]
}) {
  const router = useRouter()
  const [question, setQuestion] = useState("")
  const [focus, setFocus] = useState({ productId: "", supplierId: "", customerId: "", vanId: "", sellerId: "" })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const waiting = useWaiting(busy)

  const ask = async () => {
    if (question.trim().length < 4) {
      setError("Écrivez votre question")
      return
    }
    setBusy(true)
    setError(null)
    try {
      const id = await post({ question, focus })
      setQuestion("")
      router.push(`${baseHref}&r=${id}`)
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Analyse impossible")
    } finally {
      setBusy(false)
    }
  }

  const select = (key: keyof typeof focus, options: SearchOption[], placeholder: string) => (
    <SearchSelect value={focus[key]} onChange={(value) => setFocus((current) => ({ ...current, [key]: value }))} options={options} placeholder={placeholder} emptyLabel="—" />
  )

  return (
    <div className="space-y-3">
      <textarea
        value={question}
        onChange={(event) => setQuestion(event.target.value)}
        rows={3}
        maxLength={2000}
        disabled={busy}
        placeholder="Posez votre question comme à votre directeur commercial…"
        className="block w-full rounded-2xl border-0 bg-white px-4 py-3 text-[15px] text-slate-900 ring-1 ring-inset ring-slate-200 outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-violet-500"
      />
      <div className="flex flex-wrap gap-1.5">
        {IDEAS.map((idea) => (
          <button key={idea} type="button" onClick={() => setQuestion(idea)} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600 hover:bg-violet-50 hover:text-violet-700">
            {idea}
          </button>
        ))}
      </div>
      <details className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200">
        <summary className="cursor-pointer text-xs font-semibold text-slate-600">Viser un article, un fournisseur, un client, une voiture ou un vendeur (facultatif)</summary>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {select("productId", products, "Article…")}
          {select("supplierId", suppliers, "Fournisseur…")}
          {select("customerId", customers, "Client…")}
          {select("vanId", vans, "Voiture…")}
          {select("sellerId", sellers, "Vendeur…")}
        </div>
      </details>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={ask}
          disabled={busy}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-violet-600 px-5 text-sm font-semibold text-white shadow-sm hover:bg-violet-700 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {busy ? "Réflexion…" : "Demander"}
        </button>
        {busy ? (
          <span className="text-xs text-slate-500">
            {waiting.text} {waiting.seconds}s
          </span>
        ) : null}
      </div>
      {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
    </div>
  )
}
