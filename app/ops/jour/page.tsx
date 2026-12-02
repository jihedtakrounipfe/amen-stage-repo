import { pocketOf } from "@/lib/ops/cash-math"
import { customerScope } from "@/lib/ops/access"
import { canOpenPage } from "@/lib/ops/pages"
import { IfPage } from "@/app/ops/_components/if-page"
import { guardPage } from "@/lib/ops/guard"
import Link from "next/link"
import { headers } from "next/headers"
import { ArrowRight, Check, Flag, Gauge, Play, ShoppingCart, Truck, Banknote } from "lucide-react"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing } from "@/lib/ops/queries"
import { formatTnd } from "@/lib/ops/money"
import { prisma } from "@/lib/prisma"
import { DayHistory } from "./day-history"
import { ruleIsDue } from "@/lib/ops/visits"
import { buildTourPack } from "@/lib/ops/tour-pack"
import { loadGoalBoard } from "@/lib/ops/objective-board"
import { documentSign, formatBp, isCopiedPayment, rateBp, tnCalendar, tnDayRange, tnMonthKey, tnMonthRange } from "@/lib/ops/live"
import { OpsMissing } from "../_components/shell"
import { InstallApp } from "../_components/install-app"
import { FieldDay } from "../_components/field-day"
import { GoalLine } from "../_components/goal-card"
import { OpsCard, OpsProgressBar, OpsStatStrip } from "../_components/ui"
import { valueOf } from "@/lib/ops/packaging"
import { currentVan, vanHolders } from "@/lib/ops/vans"
import { switchVanAction } from "@/app/actions/ops"
import { OpsDrawer } from "../_components/drawer"
import { OpsForm } from "../_components/form"
import { TourClock } from "../_components/tour-clock"
import { EndTourButton, ReopenTourButton, StartTourCard } from "../_components/tour-controls"
import { offlineStamp, tourPhase } from "@/lib/ops/tour-day"
import { formatUnits } from "@/lib/ops/packaging"
import { CashSummary, LoadReceipt } from "./day-panels"

function dinars(millimes: number) {
  const value = Math.round(millimes / 1000)
  return `${value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TND`
}

export default async function DayPage() {
  await guardPage("/jour")
  const ctx = await getOpsContext()
  if (!ctx.canSell) return <p className="text-sm text-slate-600">Cette page est celle du vendeur.</p>
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  try {
    const now = new Date()
    const today = tnDayRange(now)
    const month = tnMonthKey(now)
    const monthRange = tnMonthRange(month)
    const { van: dayVan, vans } = await currentVan(ctx)
    const [pack, monthBoard, yearBoard, tour, sortie, docs, payments, moves, rules, van, monthDocs, goals] = await Promise.all([
      buildTourPack(ctx, now),
      loadGoalBoard(ctx, month, { sellerUserId: ctx.userId, now }),
      loadGoalBoard(ctx, month.slice(0, 4), { sellerUserId: ctx.userId, now }),
      prisma.opsTour.findFirst({
        where: { sellerUserId: ctx.userId, date: { gte: today.from, lt: today.to }, status: { not: "CANCELLED" } },
        include: { stops: { orderBy: { sort: "asc" }, include: { customer: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.opsSortie.findFirst({
        where: { sellerUserId: ctx.userId, createdAt: { gte: today.from, lt: today.to } },
        orderBy: { createdAt: "desc" },
        include: { lines: { include: { product: { select: { name: true, unitsPerCarton: true } } } }, van: { select: { name: true } } },
      }),
      prisma.opsDocument.findMany({
        where: { sellerUserId: ctx.userId, createdAt: { gte: today.from, lt: today.to }, status: { not: "CANCELLED" } },
        select: { kind: true, htMillimes: true, sourceDocumentId: true },
      }),
      prisma.opsPayment.findMany({
        where: {
          paidAt: { gte: today.from, lt: today.to },
          method: { notIn: ["CREDIT", "WITHHOLDING"] },
          document: { sellerUserId: ctx.userId, status: { not: "CANCELLED" }, kind: { not: "AVOIR" } },
        },
        select: { method: true, amountMillimes: true, paidAt: true, document: { select: { sourceDocumentId: true, createdAt: true } } },
      }),
      prisma.opsCashMove.findMany({
        where: { cancelledAt: null,  sellerUserId: ctx.userId, createdAt: { gte: today.from, lt: today.to } },
        select: { kind: true, amountMillimes: true },
      }),
      prisma.opsVisitRule.findMany({
        where: { active: true, customer: { active: true, ...customerScope(ctx) } },
        include: { customer: true, product: true },
        take: 60,
      }),
      prisma.opsLocation.findFirst({
        where: { id: dayVan?.id ?? "-" },
        include: { stocks: { where: { onHand: { gt: 0 } }, include: { product: { select: { sellMillimes: true, costMillimes: true, unitsPerCarton: true } } } } },
      }),
      prisma.opsDocument.findMany({
        where: { sellerUserId: ctx.userId, createdAt: { gte: monthRange.from, lt: monthRange.to }, status: { not: "CANCELLED" } },
        select: { kind: true, htMillimes: true, sourceDocumentId: true },
      }),
      prisma.opsObjective.findMany({ where: { month, sellerUserId: ctx.userId, metric: "TURNOVER", productId: null } }),
    ])

    const myGoals = [...monthBoard.rows, ...yearBoard.rows]
    const sales = docs.filter((doc) => !(doc.kind === "INVOICE" && doc.sourceDocumentId))
    const ht = sales.reduce((sum, doc) => sum + documentSign(doc.kind) * doc.htMillimes, 0)
    const saleCount = sales.filter((doc) => doc.kind !== "AVOIR").length
    const real = payments.filter((payment) => !isCopiedPayment(payment, payment.document))
    const collected = real.reduce((sum, payment) => sum + payment.amountMillimes, 0)
    const cashSales = real.filter((payment) => payment.method === "CASH").reduce((sum, payment) => sum + payment.amountMillimes, 0)
    const floated = moves.filter((move) => move.kind === "FLOAT").reduce((sum, move) => sum + move.amountMillimes, 0)
    const remitted = moves.filter((move) => move.kind === "REMITTANCE").reduce((sum, move) => sum + move.amountMillimes, 0)
    const pocket = pocketOf(moves, cashSales)
    const vanValue = van?.stocks.reduce((sum, row) => sum + valueOf(row.onHand, row.product.sellMillimes, row.product), 0) ?? 0
    const vanUnits = van?.stocks.reduce((sum, row) => sum + row.onHand, 0) ?? 0

    const stops = tour?.stops ?? []
    const visited = stops.filter((stop) => stop.status === "VISITED").length
    const dueStops = rules.filter((rule) => ruleIsDue(rule, rule.customer.lastVisitAt))

    const monthHt = monthDocs
      .filter((doc) => !(doc.kind === "INVOICE" && doc.sourceDocumentId))
      .reduce((sum, doc) => sum + documentSign(doc.kind) * doc.htMillimes, 0)
    const target = goals.reduce((sum, goal) => sum + goal.targetMillimes, 0)
    const { day } = tnCalendar(now)
    const expected = target > 0 ? Math.round((target * day) / monthRange.daysInMonth) : 0
    const remainingDays = Math.max(1, monthRange.daysInMonth - day + 1)

    const dateLabel = new Date(now.getTime() + 3_600_000).toLocaleDateString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    })

    const phase = tourPhase(tour)
    const [holders, sessions] = await Promise.all([
      vanHolders(vans.map((row) => row.id), ctx.userId),
      prisma.opsTour.count({ where: { sellerUserId: ctx.userId, date: { gte: today.from, lt: today.to }, status: { not: "CANCELLED" }, startedAt: { not: null } } }),
    ])
    const canLoad = canOpenPage(ctx, "/sortie")
    const canSellNow = phase === "IN_PROGRESS" || ctx.canSellWithoutTour
    const driven = tour?.startKm != null && tour?.endKm != null ? tour.endKm - tour.startKm : null
    const handOver = real.filter((payment) => payment.method === "CHECK" || payment.method === "TRAITE")
    const handOverTotal = handOver.reduce((sum, payment) => sum + payment.amountMillimes, 0)
    const steps: Array<{ title: string; text: string; done: boolean; href?: string; icon: typeof Truck; action?: React.ReactNode }> = [
      {
        title: canLoad ? "Charger la voiture" : "Recevoir le chargement",
        text: sortie
          ? `Bon ${sortie.number}${sortie.status === "CLOSED" ? " · arrêté fait" : sortie.receivedAt ? ` · reçu à ${sortie.receivedAt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Tunis" })}` : canLoad ? "" : " · vérifiez et confirmez"}`
          : canLoad
            ? "Sortir le stock du dépôt et imprimer le bon"
            : "Le magasin charge votre voiture et vous remet le bon",
        done: canLoad ? Boolean(sortie) : Boolean(sortie?.receivedAt),
        href: canLoad ? href("/sortie") : undefined,
        icon: Truck,
        action: sortie && !canLoad ? (
          <LoadReceipt
            sortieId={sortie.id}
            number={sortie.number}
            vanName={sortie.van.name}
            receivedAt={sortie.receivedAt ? sortie.receivedAt.toISOString() : null}
            receiveNote={sortie.receiveNote}
            lines={sortie.lines
              .map((line) => ({ name: line.product.name, loaded: formatUnits(line.qtyOut, line.product), before: line.openingQty > 0 ? formatUnits(line.openingQty, line.product) : null }))
              .sort((a, b) => a.name.localeCompare(b.name, "fr"))}
          />
        ) : undefined,
      },
      {
        title: "Démarrer la tournée",
        text: phase === "NOT_STARTED" ? "Relever le compteur de la voiture" : `Départ à ${tour?.startKm != null ? `${tour.startKm.toLocaleString("fr-FR")} km` : "—"}`,
        done: phase !== "NOT_STARTED",
        href: phase === "NOT_STARTED" ? "#demarrer" : undefined,
        icon: Play,
      },
      {
        title: "Visiter et vendre",
        text: `${stops.length ? `${visited}/${stops.length} visite(s)` : `${dueStops.length} client(s) à voir`} · ${saleCount ? `${saleCount} vente(s), ${dinars(ht)}` : "aucune vente"}`,
        done: phase === "DONE" || (stops.length > 0 && visited >= stops.length),
        // La liste des clients du jour (Vendre, Pointer, Encaisser), juste en dessous.
        href: phase === "NOT_STARTED" && !ctx.canSellWithoutTour ? "#demarrer" : "#clients",
        icon: ShoppingCart,
      },
      {
        title: "Terminer la tournée",
        text: phase === "DONE" ? (driven != null ? `${driven.toLocaleString("fr-FR")} km parcourus` : "Tournée terminée") : "Relever le compteur au retour",
        done: phase === "DONE",
        icon: Flag,
      },
      {
        title: "Verser la caisse",
        text: pocket > 0 ? `${formatTnd(pocket)} à verser` : remitted > 0 ? "Caisse versée" : "Rien à verser",
        done: remitted > 0 && pocket <= 0,
        href: canOpenPage(ctx, "/tresorerie") ? href("/tresorerie") : undefined,
        icon: Banknote,
        action: (
          <CashSummary
            floated={floated}
            cashSales={cashSales}
            remitted={remitted}
            pocket={pocket}
            handOverCount={handOver.length}
            handOverTotal={handOverTotal}
          />
        ),
      },
    ]
    const nextStep = steps.findIndex((step) => !step.done)

    return (
      <div className="space-y-6">
        {/* En-tête */}
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-violet-600 to-fuchsia-500 p-5 text-white shadow-lg shadow-violet-500/20 sm:p-7">
          <p className="text-sm font-medium capitalize text-white/80">{dateLabel}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Bonjour {ctx.name.split(" ")[0] || ""} 👋</h1>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">
              <Truck className="h-3.5 w-3.5" />
              {van ? `${van.name}${van.plate ? ` · ${van.plate}` : ""}` : "Aucune voiture liée"}
            </span>
            {van ? (
              <span className="rounded-full bg-white/15 px-3 py-1.5 backdrop-blur">
                {vanUnits} pièce(s) · {dinars(vanValue)} en voiture
              </span>
            ) : null}
          </div>
          {vans.length > 1 ? (
            <div className="mt-3 text-slate-900">
              <OpsDrawer label="Changer de voiture" variant="secondary" icon="none" size="sm" title="Voiture du jour" description="Remplacement, panne ou échange : choisissez la voiture utilisée aujourd’hui.">
                <OpsForm action={switchVanAction} submit="Utiliser cette voiture">
                  <div className="space-y-2">
                    {vans.map((row) => (
                      <label key={row.id} className="flex cursor-pointer items-center gap-3 rounded-xl p-3 text-sm ring-1 ring-inset ring-slate-200 has-[:checked]:bg-violet-50 has-[:checked]:ring-violet-400">
                        <input type="radio" name="toId" value={row.id} defaultChecked={row.id === van?.id} required className="h-4 w-4 accent-violet-600" />
                        <span className="min-w-0">
                          <span className="block font-semibold text-slate-900">{row.name}{row.plate ? ` · ${row.plate}` : ""}</span>
                          <span className="block text-xs text-slate-500">
                            {row.id === van?.id ? "Voiture actuelle" : row.sellerUserId === ctx.userId ? "Ma voiture" : "Voiture attribuée (remplacement)"}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                  {van && vanUnits > 0 ? (
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">
                      <input type="checkbox" name="moveStock" value="1" className="mt-0.5 h-4 w-4 accent-violet-600" />
                      <span>
                        <span className="font-semibold">Transférer tout le stock de {van.name}</span>
                        <span className="block text-xs">
                          Panne ou échange en cours de route : les {vanUnits} pièce(s) passent dans la nouvelle voiture, le bon de sortie et la tournée suivent.
                        </span>
                      </span>
                    </label>
                  ) : null}
                </OpsForm>
              </OpsDrawer>
            </div>
          ) : null}
          {phase === "IN_PROGRESS" && tour?.startedAt ? (
            <div className="mt-5 rounded-2xl bg-white/10 p-4 backdrop-blur">
              <p className="text-xs font-semibold uppercase tracking-wide text-white/80">Tournée en cours</p>
              <div className="mt-1">
                <TourClock startedAt={tour.startedAt.toISOString()} />
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-white/85">
                <Gauge className="h-4 w-4" /> Départ : {tour.startKm != null ? `${tour.startKm.toLocaleString("fr-FR")} km` : "—"}
                {stops.length ? ` · ${visited}/${stops.length} visite(s)` : ""}
              </p>
            </div>
          ) : null}
          {phase === "DONE" && tour?.startedAt ? (
            <div className="mt-5 rounded-2xl bg-white/10 p-4 backdrop-blur">
              <p className="text-xs font-semibold uppercase tracking-wide text-white/80">Tournée terminée</p>
              <div className="mt-1">
                <TourClock startedAt={tour.startedAt.toISOString()} endedAt={(tour.endedAt ?? now).toISOString()} />
              </div>
              <p className="mt-1 text-sm text-white/85">
                {driven != null ? `${driven.toLocaleString("fr-FR")} km parcourus · ` : ""}
                {saleCount} vente(s) · {dinars(ht)}
              </p>
              <div className="mt-3 text-slate-900">
                <ReopenTourButton tourId={tour.id} />
              </div>
            </div>
          ) : null}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            {canSellNow ? (
              <IfPage path="/terrain">
                <Link
                  href={href("/terrain")}
                  className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-white text-lg font-bold text-violet-700 shadow-sm transition hover:bg-violet-50 sm:px-8"
                >
                  <ShoppingCart className="h-5 w-5" /> Vendre
                </Link>
              </IfPage>
            ) : null}
            {phase === "NOT_STARTED" ? (
              <a
                href="#demarrer"
                className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-white text-lg font-bold text-violet-700 shadow-sm transition hover:bg-violet-50 sm:px-8"
              >
                <Play className="h-5 w-5 fill-violet-700" /> Démarrer ma tournée
              </a>
            ) : null}
            {phase === "IN_PROGRESS" && tour ? (
              <div className="text-slate-900">
                <EndTourButton tourId={tour.id} startKm={tour.startKm} visited={visited} planned={stops.length} sales={`${saleCount} · ${dinars(ht)}`} size="lg" />
              </div>
            ) : null}
          </div>
        </div>

        {phase === "NOT_STARTED" ? <StartTourCard vans={vans} vanId={van?.id ?? null} userId={ctx.userId} loaded={Boolean(sortie)} holders={holders} /> : null}
        {phase === "DONE" ? (
          <StartTourCard vans={vans} vanId={van?.id ?? null} userId={ctx.userId} loaded={Boolean(sortie)} holders={holders} session={sessions + 1} />
        ) : null}

        <InstallApp />

        {/* Clients du jour : Vendre, Pointer la visite, Encaisser (marche aussi sans réseau). */}
        <FieldDay initialPack={pack} terrainHref={href("/terrain")} autoPrepare={phase === "IN_PROGRESS" || Boolean(sortie?.receivedAt)} sellOpen={canSellNow} stamp={offlineStamp(tour, sortie)} />

        <OpsStatStrip
          items={[
            { label: "Ventes du jour", value: dinars(ht), hint: `${saleCount} vente(s) HT`, icon: "cart", tone: "violet" },
            { label: "Encaissé", value: dinars(collected), hint: "Espèces, chèques, virements", icon: "coins", tone: "emerald" },
            { label: "Dans la poche", value: dinars(pocket), hint: "À verser en fin de journée", icon: "wallet", tone: pocket > 0 ? "amber" : "slate", href: canOpenPage(ctx, "/tresorerie") ? href("/tresorerie") : undefined },
            { label: "Visites", value: stops.length ? `${visited}/${stops.length}` : String(dueStops.length), hint: stops.length ? "Passages faits" : "Clients à voir", icon: "pin", tone: "sky", href: canOpenPage(ctx, "/tournees") ? href("/tournees") : undefined },
          ]}
        />

        <div className="grid gap-6 lg:grid-cols-5">
          {/* Étapes de la journée */}
          <OpsCard className="p-5 lg:col-span-3">
            <h2 className="text-[15px] font-semibold text-slate-900">Ma journée en {steps.length} étapes</h2>
            <ol className="mt-4 space-y-2">
              {steps.map((step, index) => {
                const Icon = step.icon
                const current = index === nextStep
                const body = (
                  <>
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                        step.done ? "bg-emerald-500 text-white" : current ? "bg-violet-600 text-white" : "bg-violet-50 text-violet-600"
                      }`}
                    >
                      {step.done ? <Check className="h-5 w-5" strokeWidth={3} /> : <Icon className="h-5 w-5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        Étape {index + 1}
                        {current ? <span className="rounded-full bg-violet-600 px-2 py-0.5 text-[10px] text-white">Maintenant</span> : null}
                      </span>
                      <span className="block font-semibold text-slate-900">{step.title}</span>
                      <span className="block text-sm text-slate-500">{step.text}</span>
                    </span>
                    {step.href && !step.action ? <ArrowRight className="h-5 w-5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-violet-500" /> : null}
                  </>
                )
                const look = `group flex items-center gap-4 rounded-2xl p-3 ring-inset transition ${
                  step.done ? "bg-emerald-50/60 ring-1 ring-emerald-100" : current ? "bg-violet-50/60 ring-2 ring-violet-300" : "bg-white ring-1 ring-slate-200"
                } ${step.href ? "hover:ring-violet-300" : ""}`
                if (step.action) {
                  return (
                    <li key={step.title} className={`${look} flex-wrap`}>
                      {body}
                      <div className="w-full pl-[3.75rem] sm:w-auto sm:pl-0">{step.action}</div>
                    </li>
                  )
                }
                return (
                  <li key={step.title}>
                    {step.href ? (
                      step.href.startsWith("#") ? (
                        <a href={step.href} className={look}>
                          {body}
                        </a>
                      ) : (
                        <Link href={step.href} className={look}>
                          {body}
                        </Link>
                      )
                    ) : (
                      <div className={look}>{body}</div>
                    )}
                  </li>
                )
              })}
            </ol>
          </OpsCard>

          {/* Mes objectifs (mois et année) */}
          <OpsCard className="p-5 lg:col-span-2">
            <h2 className="text-[15px] font-semibold text-slate-900">Mes objectifs</h2>
            {myGoals.length ? (
              <div className="divide-y divide-slate-100">
                {myGoals.slice(0, 5).map((row) => (
                  <div key={row.id}>
                    {row.period === "YEAR" ? <p className="pt-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Année {row.key}</p> : null}
                    <GoalLine row={row} />
                  </div>
                ))}
              </div>
            ) : target > 0 ? (
              <>
                <p className="mt-4 text-3xl font-bold tabular-nums tracking-tight text-slate-900">{formatBp(rateBp(monthHt, target))}</p>
                <p className="text-sm text-slate-500">
                  {dinars(monthHt)} sur {dinars(target)}
                </p>
                <div className="mt-4">
                  <OpsProgressBar valueBp={rateBp(monthHt, target)} tone={monthHt >= expected ? "good" : "warn"} />
                </div>
                <p className={`mt-4 rounded-xl px-3 py-2.5 text-sm font-medium ${monthHt >= expected ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
                  {monthHt >= expected
                    ? `Bravo, vous êtes en avance de ${dinars(monthHt - expected)}.`
                    : `Il faut ${dinars(Math.max(0, target - monthHt) / remainingDays)} par jour pour l’atteindre.`}
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm leading-6 text-slate-500">
                Aucun objectif fixé. Ventes du mois : <span className="font-semibold text-slate-900">{dinars(monthHt)}</span>.
              </p>
            )}
          </OpsCard>
        </div>

        {/* Clients du jour : marche aussi sans réseau */}


        {/* Historique des opérations du jour (ventes, encaissements, passages, versements) */}
        <DayHistory userId={ctx.userId} from={today.from} to={today.to} printBase={href("").replace(/\/$/, "")} />
        <IfPage path="/clients">
        <p className="text-center text-sm">
          <Link href={href("/clients")} className="font-semibold text-violet-700 hover:underline">
            Régler le rythme de passage d’un client →
          </Link>
        </p>
        </IfPage>
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
