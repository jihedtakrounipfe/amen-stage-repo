import { guardPage } from "@/lib/ops/guard"
import Link from "next/link"
import { headers } from "next/headers"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { prisma } from "@/lib/prisma"
import { canUseBrain, type BrainKind, type BrainMission } from "@/lib/ops/brain"
import { anomalyFingerprint, anomalyKey, applyDecisions, buildWatch, loadDecisions, recentlyResolved, watchHistory, type DecidedAnomaly, type Watch } from "@/lib/ops/watch"
import { AnomalyActions } from "./anomaly-actions"
import { OpsBadge, OpsCard, OpsPageHeader, OpsPanel, OpsTabs } from "../_components/ui"
import { BrainAsk, BrainRun } from "./brain-client"

type Json = Record<string, unknown>
const list = (value: unknown) => (Array.isArray(value) ? (value as Json[]) : [])
const text = (value: unknown) => (typeof value === "string" ? value : value == null ? "" : String(value))
const when = (date: Date) => date.toLocaleString("fr-FR", { timeZone: "Africa/Tunis", dateStyle: "medium", timeStyle: "short" })
const dayLabel = (iso: string) => {
  const date = new Date(`${iso}T12:00:00`)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })
}
const tone = (level: string) => (level === "haute" ? "danger" : level === "moyenne" ? "warn" : "neutral") as "danger" | "warn" | "neutral"

const TABS: Array<{ key: string; kind: BrainKind; label: string; run: string; intro: string }> = [
  { key: "synthese", kind: "STRATEGIE", label: "Synthèse & conseils", run: "Analyser la situation", intro: "Constats chiffrés, risques produit / fournisseur / client, opportunités et prochaines étapes." },
  { key: "alertes", kind: "ALERTES", label: "Anomalies & alertes", run: "Expliquer et prévoir avec l’IA", intro: "Anomalies calculées en continu (stock, facturation, caisse, prix, créances), puis l’IA les explique et annonce ce qui risque d’arriver." },
  { key: "tresorerie", kind: "TRESORERIE", label: "Trésorerie & échéances", run: "Analyser la trésorerie", intro: "Solde, prévision sur 13 semaines, échéances clients et fournisseurs ; l’IA dit qui relancer et quoi décaler." },
  { key: "calendrier", kind: "CALENDRIER", label: "Calendrier de visites", run: "Préparer les 2 prochaines semaines", intro: "Pour chaque voiture : les clients à voir chaque jour, regroupés par secteur, avec le motif." },
  { key: "achats", kind: "ACHATS", label: "Prévision d’achats", run: "Prévoir les achats du mois", intro: "Quoi commander, combien de cartons, quand et chez qui ; stock à écouler ; vigilance fournisseurs." },
  { key: "questions", kind: "QUESTION", label: "Poser une question", run: "", intro: "Demandez ce que vous voulez : un article, un fournisseur, un client, une voiture, une saison…" },
]

/** Petit rendu de texte : paragraphes et listes « - ». */
function Prose({ value }: { value: string }) {
  const blocks = value.split(/\n{2,}/).map((block) => block.trim()).filter(Boolean)
  return (
    <div className="space-y-2 text-[15px] leading-7 text-slate-700">
      {blocks.map((block, index) => {
        const lines = block.split("\n").map((line) => line.trim())
        if (lines.every((line) => /^[-•*]\s/.test(line)))
          return (
            <ul key={index} className="list-disc space-y-1 pl-5">
              {lines.map((line, lineIndex) => (
                <li key={lineIndex}>{line.replace(/^[-•*]\s/, "")}</li>
              ))}
            </ul>
          )
        return <p key={index}>{lines.join(" ")}</p>
      })}
    </div>
  )
}

function Strategy({ data }: { data: Json }) {
  return (
    <div className="space-y-5">
      <p className="rounded-2xl bg-violet-50 px-4 py-3 text-[15px] leading-7 text-violet-950">{text(data.resume)}</p>
      {list(data.constats).length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list(data.constats).map((row, index) => (
            <OpsCard key={index} className="p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{text(row.titre)}</p>
              <p className="mt-1 text-lg font-bold text-slate-900">{text(row.chiffre)}</p>
              <p className="mt-1 text-sm text-slate-600">{text(row.constat)}</p>
            </OpsCard>
          ))}
        </div>
      ) : null}
      {list(data.actions).length ? (
        <OpsPanel title="Prochaines étapes" icon="target" flush>
          <ol className="divide-y divide-slate-100">
            {list(data.actions).map((row, index) => (
              <li key={index} className="flex gap-3 px-5 py-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-600 text-xs font-bold text-white">{index + 1}</span>
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{text(row.action)}</p>
                  <p className="text-sm text-slate-500">
                    {text(row.qui)} · {text(row.echeance)}
                    {row.impact ? ` · ${text(row.impact)}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </OpsPanel>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-2">
        {list(data.risques).length ? (
          <OpsPanel title="Attention" icon="alert" tone="amber">
            <ul className="space-y-3">
              {list(data.risques).map((row, index) => (
                <li key={index}>
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                    <OpsBadge tone={tone(text(row.gravite))}>{text(row.domaine)}</OpsBadge>
                    {text(row.titre)}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-600">{text(row.detail)}</p>
                </li>
              ))}
            </ul>
          </OpsPanel>
        ) : null}
        {list(data.opportunites).length ? (
          <OpsPanel title="Opportunités" icon="trend" tone="emerald">
            <ul className="space-y-3">
              {list(data.opportunites).map((row, index) => (
                <li key={index}>
                  <p className="font-semibold text-slate-900">{text(row.titre)}</p>
                  <p className="mt-0.5 text-sm text-slate-600">{text(row.detail)}</p>
                </li>
              ))}
            </ul>
          </OpsPanel>
        ) : null}
      </div>
      {list(data.surveiller).length ? (
        <p className="text-sm text-slate-500">
          <span className="font-semibold text-slate-700">À surveiller : </span>
          {list(data.surveiller).map(text).join(" · ")}
        </p>
      ) : null}
    </div>
  )
}

function Calendar({ data }: { data: Json }) {
  return (
    <div className="space-y-4">
      <p className="rounded-2xl bg-violet-50 px-4 py-3 text-[15px] leading-7 text-violet-950">{text(data.resume)}</p>
      {list(data.alertes).length ? (
        <ul className="space-y-1 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {list(data.alertes).map((row, index) => (
            <li key={index}>• {text(row)}</li>
          ))}
        </ul>
      ) : null}
      {list(data.voitures).map((van) => (
        <OpsPanel key={text(van.voitureId)} title={text(van.voiture)} description={text(van.logique)} icon="truck" flush>
          <div className="divide-y divide-slate-100">
            {list(van.jours).map((day) => {
              const clients = list(day.clients)
              return (
                <details key={text(day.date)} className="group px-5 py-3">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
                    <span>
                      <span className="font-semibold capitalize text-slate-900">{dayLabel(text(day.date))}</span>
                      <span className="text-slate-500"> · {text(day.secteur)}</span>
                    </span>
                    <span className="flex items-center gap-2 text-xs text-slate-500">
                      {clients.filter((client) => client.priorite === "haute").length ? (
                        <OpsBadge tone="danger">{clients.filter((client) => client.priorite === "haute").length} prioritaire(s)</OpsBadge>
                      ) : null}
                      {clients.length} client(s)
                    </span>
                  </summary>
                  <p className="mt-1 text-sm text-slate-600">{text(day.objectif)}</p>
                  <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                    {clients.map((client) => (
                      <li key={text(client.clientId)} className="flex gap-2 text-sm">
                        <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${client.priorite === "haute" ? "bg-rose-500" : "bg-slate-300"}`} />
                        <span>
                          <span className="font-medium text-slate-900">{text(client.client)}</span>
                          <span className="text-slate-500"> — {text(client.motif)}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              )
            })}
          </div>
        </OpsPanel>
      ))}
    </div>
  )
}

function Purchases({ data }: { data: Json }) {
  const orders = list(data.commandes)
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-4 rounded-2xl bg-violet-50 px-4 py-3">
        <p className="min-w-0 flex-1 text-[15px] leading-7 text-violet-950">{text(data.resume)}</p>
        {typeof data.budgetEstimeTnd === "number" ? (
          <p className="text-right">
            <span className="block text-xs uppercase tracking-wide text-violet-700">Budget estimé</span>
            <span className="text-xl font-bold text-violet-950">{Math.round(data.budgetEstimeTnd).toLocaleString("fr-FR")} TND</span>
          </p>
        ) : null}
      </div>
      {orders.length ? (
        <OpsPanel title={`À commander (${orders.length})`} icon="cart" flush>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400">
                  <th className="px-5 py-2">Article</th>
                  <th className="px-3 py-2 text-right">Cartons</th>
                  <th className="px-3 py-2">Quand</th>
                  <th className="px-3 py-2">Fournisseur</th>
                  <th className="px-5 py-2">Pourquoi</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((row, index) => (
                  <tr key={index} className="border-b border-slate-50 align-top">
                    <td className="px-5 py-2.5 font-medium text-slate-900">
                      {text(row.article)}
                      {row.urgence === "haute" ? <span className="ml-2"><OpsBadge tone="danger">urgent</OpsBadge></span> : null}
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold tabular-nums">{text(row.cartons)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">{text(row.quand)}</td>
                    <td className="px-3 py-2.5 text-slate-600">{text(row.fournisseur)}</td>
                    <td className="px-5 py-2.5 text-slate-500">{text(row.raison)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </OpsPanel>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-2">
        {list(data.aReduire).length ? (
          <OpsPanel title="Stock à écouler" icon="box" tone="amber">
            <ul className="space-y-2 text-sm">
              {list(data.aReduire).map((row, index) => (
                <li key={index}>
                  <span className="font-semibold text-slate-900">{text(row.article)}</span>
                  <span className="text-slate-600"> — {text(row.raison)}</span>
                </li>
              ))}
            </ul>
          </OpsPanel>
        ) : null}
        {list(data.vigilanceFournisseurs).length ? (
          <OpsPanel title="Vigilance fournisseurs" icon="alert" tone="rose">
            <ul className="space-y-2 text-sm">
              {list(data.vigilanceFournisseurs).map((row, index) => (
                <li key={index}>
                  <span className="font-semibold text-slate-900">{text(row.fournisseur)}</span>
                  <span className="text-slate-600"> — {text(row.point)}</span>
                </li>
              ))}
            </ul>
          </OpsPanel>
        ) : null}
      </div>
    </div>
  )
}

const money = (value: number) => `${value.toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} TND`

function WatchAnomalies({
  watch,
  history,
  decided,
  resolved,
  showAll,
  allHref,
  who,
}: {
  watch: Watch
  history: Awaited<ReturnType<typeof watchHistory>>
  decided: DecidedAnomaly[]
  resolved: Awaited<ReturnType<typeof recentlyResolved>>
  showAll: boolean
  allHref: string
  who: (id: string) => string
}) {
  const active = decided.filter((row) => row.etat === "active")
  const parked = decided.filter((row) => row.etat !== "active")
  const shown = showAll ? decided : active
  const order = { haute: 0, moyenne: 1, basse: 2 } as const
  return (
    <div className="space-y-4">
      <OpsPanel
        title={active.length ? `${active.length} anomalie(s) à traiter` : "Rien à traiter"}
        description={`Calcul de l’application, ${watch.calculeLe}${history.length > 1 ? ` · la veille : ${history.at(-2)?.anomalies ?? 0}` : ""}. Une anomalie disparaît d’elle-même quand sa cause est réglée.`}
        icon="alert"
        tone={active.some((row) => row.gravite === "haute") ? "rose" : "emerald"}
        actions={
          parked.length ? (
            <Link href={allHref} className="text-xs font-semibold text-violet-700 hover:underline">
              {showAll ? "Masquer les justifiées et reportées" : `Voir aussi ${parked.length} justifiée(s) ou reportée(s)`}
            </Link>
          ) : null
        }
        flush
      >
        <div className="divide-y divide-slate-100">
          {[...shown].sort((a, b) => order[a.gravite] - order[b.gravite]).map((row) => (
            <div key={row.key} className={`flex flex-wrap items-start justify-between gap-3 px-5 py-3 ${row.etat !== "active" ? "bg-slate-50/70 opacity-75" : ""}`}>
              <div className="min-w-0 max-w-2xl">
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                  <OpsBadge tone={tone(row.gravite)}>{row.domaine}</OpsBadge>
                  {row.titre}
                  {row.montant != null ? <span className="font-normal tabular-nums text-slate-500">· {money(row.montant)}</span> : null}
                </p>
                <p className="mt-0.5 text-sm text-slate-500">{row.detail}</p>
                {row.changee && row.decision ? (
                  <p className="mt-1 text-xs font-semibold text-amber-700">
                    A changé depuis votre validation du {row.decision.createdAt.toLocaleDateString("fr-FR")} ({row.decision.reason})
                  </p>
                ) : null}
                {row.etat === "justifiee" && row.decision ? (
                  <p className="mt-1 text-xs text-emerald-700">
                    Justifiée par {who(row.decision.userId)} le {row.decision.createdAt.toLocaleDateString("fr-FR")} : {row.decision.reason}
                  </p>
                ) : null}
                {row.etat === "reportee" && row.decision?.until ? (
                  <p className="mt-1 text-xs text-slate-500">
                    Reportée par {who(row.decision.userId)} jusqu’au {row.decision.until.toLocaleDateString("fr-FR")}
                  </p>
                ) : null}
              </div>
              <AnomalyActions anomalyKey={row.key} fingerprint={anomalyFingerprint(row)} decided={row.etat !== "active"} />
            </div>
          ))}
          {!shown.length ? <p className="px-5 py-4 text-sm text-slate-500">Stock, facturation, caisse, prix, créances et fournisseurs : rien d’anormal à traiter.</p> : null}
        </div>
      </OpsPanel>
      {resolved.length ? (
        <OpsPanel title={`Résolu récemment (${resolved.length})`} description="Anomalies des derniers jours qui ont disparu : leur cause a été réglée." icon="check" tone="emerald">
          <ul className="space-y-1 text-sm">
            {resolved.map(({ row, lastSeen }) => (
              <li key={anomalyKey(row)} className="flex flex-wrap justify-between gap-2 text-slate-600">
                <span>
                  <span className="text-emerald-600">✓</span> {row.titre}
                </span>
                <span className="text-xs text-slate-400">vue pour la dernière fois le {lastSeen.toLocaleDateString("fr-FR")}</span>
              </li>
            ))}
          </ul>
        </OpsPanel>
      ) : null}
    </div>
  )
}

function Alerts({ data }: { data: Json }) {
  return (
    <div className="space-y-4">
      <p className="rounded-2xl bg-violet-50 px-4 py-3 text-[15px] leading-7 text-violet-950">
        {text(data.resume)} {data.tendance ? <span className="text-violet-900/70">{text(data.tendance)}</span> : null}
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <OpsPanel title="Alertes expliquées" icon="alert" tone="rose">
          <ul className="space-y-3">
            {list(data.alertes).map((row, index) => (
              <li key={index}>
                <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                  <OpsBadge tone={tone(text(row.gravite))}>{text(row.domaine)}</OpsBadge>
                  {text(row.titre)}
                </p>
                <p className="mt-0.5 text-sm text-slate-600">{text(row.explication)}</p>
                <p className="mt-0.5 text-sm font-medium text-violet-800">→ {text(row.action)}</p>
              </li>
            ))}
          </ul>
        </OpsPanel>
        <OpsPanel title="Ce qui risque d’arriver" icon="calendar" tone="amber">
          <ul className="space-y-3">
            {list(data.previsions).map((row, index) => (
              <li key={index}>
                <p className="font-semibold text-slate-900">
                  <span className="mr-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">{text(row.horizon)}</span>
                  {text(row.sujet)}
                </p>
                <p className="mt-0.5 text-sm text-slate-600">{text(row.prevision)}</p>
                <p className="mt-0.5 text-xs text-slate-400">Signal : {text(row.signal)}</p>
                <p className="mt-0.5 text-sm font-medium text-violet-800">→ {text(row.aFaire)}</p>
              </li>
            ))}
          </ul>
        </OpsPanel>
      </div>
    </div>
  )
}

function WatchTreasury({ watch }: { watch: Watch }) {
  const t = watch.tresorerie
  const max = Math.max(1, ...t.prevision.map((row) => Math.abs(row.solde)))
  const dues = (title: string, data: Watch["echeances"]["clients"]) => (
    <OpsPanel title={title} description={`En retard ${money(data.enRetard)} · sous 7 j ${money(data.sous7j)} · sous 30 j ${money(data.sous30j)}`} flush>
      <details className="px-5 pb-4">
        <summary className="cursor-pointer text-xs font-semibold text-violet-700">Voir les {data.liste.length} échéance(s) des 90 jours</summary>
        <ul className="mt-2 divide-y divide-slate-100 text-sm">
          {data.liste.map((row, index) => (
            <li key={index} className="flex justify-between gap-3 py-1.5">
              <span className="min-w-0 truncate">
                <span className={row.enRetardJours ? "font-semibold text-rose-700" : "text-slate-500"}>{row.date}</span> · {row.tiers}
                <span className="text-slate-400"> · {row.piece} · {row.mode === "SOLDE" ? "reste dû" : row.mode.toLowerCase()}</span>
              </span>
              <span className="shrink-0 tabular-nums">{money(row.montant)}</span>
            </li>
          ))}
        </ul>
      </details>
    </OpsPanel>
  )
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <OpsCard className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Trésorerie aujourd’hui</p>
          <p className={`mt-1 text-xl font-bold ${t.soldeActuel < 0 ? "text-rose-700" : "text-slate-900"}`}>{money(t.soldeActuel)}</p>
          <p className="text-xs text-slate-500">Caisse {money(t.detail.caisse)} · vendeurs {money(t.detail.especesVendeurs)} · banque {money(t.detail.banque)}</p>
        </OpsCard>
        <OpsCard className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">À encaisser sous 30 j</p>
          <p className="mt-1 text-xl font-bold text-emerald-700">{money(watch.echeances.clients.sous30j)}</p>
          <p className="text-xs text-rose-600">dont en retard : {money(watch.echeances.clients.enRetard)}</p>
        </OpsCard>
        <OpsCard className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">À payer sous 30 j</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{money(watch.echeances.fournisseurs.sous30j)}</p>
          <p className="text-xs text-rose-600">dont échu : {money(watch.echeances.fournisseurs.enRetard)}</p>
        </OpsCard>
      </div>
      <OpsPanel title="Prévision sur 13 semaines" description="Solde + échéances clients attendues − échéances fournisseurs − salaires estimés (sans les futures ventes au comptant)." icon="trend" flush>
        <div className="space-y-1 px-5 pb-4">
          {t.prevision.map((row) => (
            <div key={row.semaine} className="grid grid-cols-[88px_1fr_110px] items-center gap-3 text-xs">
              <span className="text-slate-500">{row.semaine.slice(5).split("-").reverse().join("/")}</span>
              <span className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                <span className={`block h-full rounded-full ${row.solde < 0 ? "bg-rose-500" : "bg-emerald-500"}`} style={{ width: `${Math.max(2, (Math.abs(row.solde) * 100) / max)}%` }} />
              </span>
              <span className={`text-right font-semibold tabular-nums ${row.solde < 0 ? "text-rose-700" : "text-slate-700"}`} title={`+${row.entrees} / −${row.sorties}`}>
                {money(row.solde)}
              </span>
            </div>
          ))}
        </div>
      </OpsPanel>
      <div className="grid gap-4 lg:grid-cols-2">
        {dues("Échéances clients", watch.echeances.clients)}
        {dues("Échéances fournisseurs", watch.echeances.fournisseurs)}
      </div>
    </div>
  )
}

function Treasury({ data }: { data: Json }) {
  return (
    <div className="space-y-4">
      <p className="rounded-2xl bg-violet-50 px-4 py-3 text-[15px] leading-7 text-violet-950">{text(data.resume)}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <OpsPanel title="À récupérer en premier" icon="wallet" tone="emerald">
          <ul className="space-y-2 text-sm">
            {list(data.recouvrement).map((row, index) => (
              <li key={index}>
                <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                  <OpsBadge tone={tone(text(row.priorite))}>{text(row.priorite)}</OpsBadge>
                  {text(row.client)} · {typeof row.montant === "number" ? money(row.montant) : ""}
                </p>
                <p className="text-slate-600">{text(row.conseil)}</p>
              </li>
            ))}
          </ul>
        </OpsPanel>
        <OpsPanel title="Actions de trésorerie" icon="target">
          <ul className="space-y-2 text-sm">
            {list(data.actions).map((row, index) => (
              <li key={index}>
                <span className="font-semibold text-slate-900">{text(row.action)}</span>
                <span className="text-slate-500"> — {text(row.effet)}</span>
              </li>
            ))}
            {list(data.fournisseurs).map((row, index) => (
              <li key={`f${index}`}>
                <span className="font-semibold text-slate-900">{text(row.fournisseur)}</span>
                <span className="text-slate-500"> — {text(row.conseil)}</span>
              </li>
            ))}
          </ul>
        </OpsPanel>
      </div>
      {list(data.semainesTendues).length ? (
        <p className="rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-900">
          Semaines tendues : {list(data.semainesTendues).map((row) => `${text(row.semaine)} (${typeof row.solde === "number" ? money(row.solde) : ""}, ${text(row.cause)})`).join(" · ")}
        </p>
      ) : null}
      {text(data.previsionCommentee) ? <p className="text-sm text-slate-600">{text(data.previsionCommentee)}</p> : null}
    </div>
  )
}

function Answer({ data }: { data: Json }) {
  return (
    <div className="space-y-3">
      <Prose value={text(data.reponse)} />
      {list(data.actions).length ? (
        <ul className="space-y-1.5 rounded-xl bg-violet-50 px-4 py-3 text-sm">
          {list(data.actions).map((row, index) => (
            <li key={index}>
              <span className="font-semibold text-violet-950">→ {text(row.action)}</span>
              <span className="text-violet-900/70"> — {text(row.pourquoi)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {text(data.donneesManquantes) ? <p className="text-xs text-slate-400">Pour aller plus loin : {text(data.donneesManquantes)}</p> : null}
    </div>
  )
}

export default async function BrainPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await guardPage("/conseiller")
  const ctx = await getOpsContext()
  if (!canUseBrain(ctx)) return <p className="text-sm text-slate-600">Réservé à la direction, au pilotage et à la finance.</p>
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  const sp = await searchParams
  const tab = TABS.find((item) => item.key === sp.vue) ?? TABS[0]
  const baseHref = `${href("/conseiller")}?vue=${tab.key}`

  let reports: Awaited<ReturnType<typeof prisma.opsAiReport.findMany>> = []
  let missing = false
  try {
    reports = await prisma.opsAiReport.findMany({ where: { kind: tab.kind }, orderBy: { createdAt: "desc" }, take: tab.kind === "QUESTION" ? 20 : 8 })
  } catch {
    missing = true
  }
  const shown = reports.find((row) => row.id === sp.r) ?? reports[0]
  const users = await prisma.user.findMany({ where: { id: { in: [...new Set(reports.map((row) => row.createdByUserId))] } }, select: { id: true, name: true, email: true } })
  const who = (id: string) => users.find((user) => user.id === id)?.name || users.find((user) => user.id === id)?.email?.split("@")[0] || "—"

  const watchData = tab.kind === "ALERTES" || tab.kind === "TRESORERIE" ? await Promise.all([buildWatch(), watchHistory(30)]).catch(() => null) : null
  const alertState =
    tab.kind === "ALERTES" && watchData
      ? await Promise.all([loadDecisions(), recentlyResolved(watchData[0].anomalies)]).then(([decisions, resolved]) => ({ decided: applyDecisions(watchData[0].anomalies, decisions), resolved, deciders: [...new Set(decisions.map((row) => row.userId))] }))
      : null
  const deciders = alertState ? await prisma.user.findMany({ where: { id: { in: alertState.deciders } }, select: { id: true, name: true, email: true } }) : []
  const deciderName = (id: string) => deciders.find((user) => user.id === id)?.name || deciders.find((user) => user.id === id)?.email?.split("@")[0] || "—"

  const focusOptions =
    tab.kind === "QUESTION"
      ? await Promise.all([
          prisma.opsProduct.findMany({ where: { active: true }, select: { id: true, name: true, sku: true }, orderBy: { name: "asc" } }),
          prisma.opsSupplier.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
          prisma.opsCustomer.findMany({ where: { active: true }, select: { id: true, name: true, delegation: true }, orderBy: { name: "asc" } }),
          prisma.opsLocation.findMany({ where: { active: true, kind: "VAN" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
          prisma.user.findMany({ where: { OR: [{ id: { in: (await prisma.opsLocation.findMany({ where: { kind: "VAN" }, select: { sellerUserId: true } })).map((row) => row.sellerUserId).filter((id): id is string => Boolean(id)) } }] }, select: { id: true, name: true, email: true }, orderBy: { name: "asc" } }),
        ])
      : null

  return (
    <div className="space-y-6">
      <OpsPageHeader
        icon="sparkles"
        eyebrow="Pilotage"
        title="Conseiller IA"
        description="Le cerveau commercial de l’application : les chiffres sont calculés sur vos ventes, achats, stocks et clients, puis l’IA propose le plan d’action. Rien ne change sans vous."
      />
      <OpsTabs tabs={TABS.map((item) => ({ href: `${href("/conseiller")}?vue=${item.key}`, label: item.label, active: item.key === tab.key }))} />

      {missing ? (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">La table des analyses n’existe pas encore en base : elle sera créée à la mise en ligne.</p>
      ) : null}

      {tab.kind === "QUESTION" && focusOptions ? (
        <OpsPanel title="Votre question" description={tab.intro} icon="sparkles">
          <BrainAsk
            baseHref={baseHref}
            products={focusOptions[0].map((row) => ({ value: row.id, label: row.name, hint: row.sku }))}
            suppliers={focusOptions[1].map((row) => ({ value: row.id, label: row.name }))}
            customers={focusOptions[2].map((row) => ({ value: row.id, label: row.name, hint: row.delegation }))}
            vans={focusOptions[3].map((row) => ({ value: row.id, label: row.name }))}
            sellers={focusOptions[4].map((row) => ({ value: row.id, label: row.name || row.email || "Vendeur" }))}
          />
        </OpsPanel>
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-white px-5 py-4 ring-1 ring-slate-900/[0.06]">
          <div className="min-w-0 max-w-xl">
            <p className="text-sm text-slate-600">{tab.intro}</p>
            {shown ? (
              <p className="mt-1 text-xs text-slate-400">
                Analyse du {when(shown.createdAt)} par {who(shown.createdByUserId)}
                {shown.question ? ` · consigne : « ${shown.question} »` : ""}
              </p>
            ) : (
              <p className="mt-1 text-xs text-slate-400">Aucune analyse pour l’instant.</p>
            )}
          </div>
          <BrainRun kind={tab.kind as BrainMission} label={tab.run} baseHref={baseHref} />
        </div>
      )}

      {tab.kind !== "QUESTION" && reports.length > 1 ? (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-400">Analyses précédentes :</span>
          {reports.map((row) => (
            <Link
              key={row.id}
              href={`${baseHref}&r=${row.id}`}
              className={`rounded-full px-2.5 py-1 ${row.id === shown?.id ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-violet-50"}`}
            >
              {row.createdAt.toLocaleDateString("fr-FR", { timeZone: "Africa/Tunis", day: "numeric", month: "short" })}
            </Link>
          ))}
        </div>
      ) : null}

      {tab.kind === "ALERTES" && watchData && alertState ? (
        <WatchAnomalies
          watch={watchData[0]}
          history={watchData[1]}
          decided={alertState.decided}
          resolved={alertState.resolved}
          showAll={sp.tout === "1"}
          allHref={`${baseHref}${sp.tout === "1" ? "" : "&tout=1"}`}
          who={deciderName}
        />
      ) : null}
      {tab.kind === "TRESORERIE" && watchData ? <WatchTreasury watch={watchData[0]} /> : null}
      {tab.kind === "ALERTES" && shown ? <Alerts data={shown.payload as Json} /> : null}
      {tab.kind === "TRESORERIE" && shown ? <Treasury data={shown.payload as Json} /> : null}
      {tab.kind === "STRATEGIE" && shown ? <Strategy data={shown.payload as Json} /> : null}
      {tab.kind === "CALENDRIER" && shown ? <Calendar data={shown.payload as Json} /> : null}
      {tab.kind === "ACHATS" && shown ? <Purchases data={shown.payload as Json} /> : null}

      {tab.kind === "QUESTION" ? (
        <div className="space-y-3">
          {reports.map((row) => (
            <details key={row.id} open={row.id === shown?.id} className="rounded-2xl bg-white px-5 py-4 ring-1 ring-slate-900/[0.06]">
              <summary className="cursor-pointer list-none">
                <p className="font-semibold text-slate-900">{row.question || row.title}</p>
                <p className="text-xs text-slate-400">
                  {when(row.createdAt)} · {who(row.createdByUserId)}
                </p>
              </summary>
              <div className="mt-3 border-t border-slate-100 pt-3">
                <Answer data={row.payload as Json} />
              </div>
            </details>
          ))}
        </div>
      ) : null}

      <p className="text-xs text-slate-400">
        Les analyses s’appuient sur les 6 derniers mois de données. Plus les ventes, achats, visites et fiches clients sont saisis, plus les conseils sont justes. L’IA peut se tromper : vérifiez avant d’agir.
      </p>
    </div>
  )
}
