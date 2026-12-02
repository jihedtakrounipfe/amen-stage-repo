import { IfPage } from "@/app/ops/_components/if-page"
import { canOpenPage } from "@/lib/ops/pages"
import { guardPage } from "@/lib/ops/guard"
import Link from "next/link"
import { headers } from "next/headers"
import { getOpsContext } from "@/lib/ops/context"
import { prisma } from "@/lib/prisma"
import { isOpsPublicHost } from "@/lib/ops/host"
import { isOpsSchemaMissing } from "@/lib/ops/queries"
import { loadLiveDashboard, type LiveDashboard } from "@/lib/ops/live-dashboard"
import { loadSellerPerformance } from "@/lib/ops/performance"
import { formatBp, tnTimeLabel } from "@/lib/ops/live"
import { formatTnd } from "@/lib/ops/money"
import { OpsMissing } from "./_components/shell"
import { OpsAvatar, OpsBadge, OpsIconChip, OpsPanel, OpsProgressBar, OpsTabs, buttonClass, type UiIcon, type UiTone } from "./_components/ui"
import { isPeriodKey, periodTabs } from "@/lib/ops/periods"
import { LiveRefresh } from "./_components/live-refresh"
import { LiveMonthChart } from "./_components/live-chart"

export const dynamic = "force-dynamic"

type Tone = "default" | "good" | "warn" | "danger"

/** Montant compact pour les grandes tuiles : « 12 480 TND » (les millimes restent dans le détail). */
function dinars(millimes: number) {
  const sign = millimes < 0 ? "-" : ""
  const value = Math.round(Math.abs(millimes) / 1000)
  return `${sign}${value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TND`
}

function Tile({
  label,
  value,
  hint,
  tone = "default",
  icon,
  chip = "violet",
  children,
}: {
  label: string
  value: string
  hint?: React.ReactNode
  tone?: Tone
  icon?: UiIcon
  chip?: UiTone
  children?: React.ReactNode
}) {
  const valueColor =
    tone === "good" ? "text-emerald-600" : tone === "warn" ? "text-amber-600" : tone === "danger" ? "text-rose-600" : "text-slate-900"
  return (
    <article className="flex min-w-0 flex-col rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/[0.06] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-slate-500">{label}</p>
        {icon ? <OpsIconChip icon={icon} tone={chip} size="sm" /> : null}
      </div>
      <p className={`mt-2 text-2xl font-bold tabular-nums tracking-tight ${valueColor}`}>{value}</p>
      {hint ? <div className="mt-1 text-xs leading-5 text-slate-500">{hint}</div> : null}
      {children ? <div className="mt-3">{children}</div> : null}
    </article>
  )
}

function SectionTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-base font-semibold text-slate-900">{children}</h2>
      {aside ? <p className="text-xs text-slate-500">{aside}</p> : null}
    </div>
  )
}

function GoalTile({
  label,
  achieved,
  goal,
  hint,
  icon,
  chip,
}: {
  label: string
  achieved: number
  goal: LiveDashboard["goals"]["turnover"]
  hint?: React.ReactNode
  icon?: UiIcon
  chip?: UiTone
}) {
  if (!goal) {
    return <Tile label={label} value={dinars(achieved)} icon={icon} chip={chip} hint={hint ?? "Pas d’objectif fixé ce mois-ci"} />
  }
  const tone: Tone = goal.behind ? "danger" : goal.achieved >= goal.expectedMillimes ? "good" : "warn"
  return (
    <Tile
      label={label}
      value={dinars(achieved)}
      icon={icon}
      chip={chip}
      tone={tone === "warn" ? "default" : tone}
      hint={
        <>
          {formatBp(goal.progressBp)} de l’objectif {dinars(goal.target)}
          <br />
          {goal.achieved >= goal.expectedMillimes
            ? `En avance de ${dinars(goal.achieved - goal.expectedMillimes)} sur le rythme`
            : `Retard de ${dinars(goal.expectedMillimes - goal.achieved)} · il faut ${dinars(goal.perDayNeeded)}/jour`}
        </>
      }
    >
      <OpsProgressBar valueBp={goal.progressBp} tone={tone} />
    </Tile>
  )
}

export default async function OpsHomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await guardPage("/")
  const ctx = await getOpsContext()
  const host = (await headers()).get("host")
  const base = isOpsPublicHost(host) ? "" : "/ops"
  const sp = await searchParams

  try {
    const showTeam = ctx.role === "ADMIN" || ctx.canInsights || ctx.canObjectives
    const [data, perf] = await Promise.all([
      loadLiveDashboard(ctx, { sellerUserId: sp.seller, period: isPeriodKey(sp.periode) ? sp.periode : "jour" }),
      showTeam ? loadSellerPerformance(ctx, "mois").catch(() => null) : Promise.resolve(null),
    ])
    const monthLabel = new Date(`${data.month}-15`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })
    const sellerLabel = data.scope.sellerUserId
      ? data.sellerOptions.find((option) => option.id === data.scope.sellerUserId)?.label || ctx.name
      : null
    const net = data.net
    // Veille de la nuit (mémoire) : rappel discret des anomalies importantes, pour la direction.
    const watch = ctx.role === "ADMIN" || ctx.canInsights || ctx.canFinance
      ? await prisma.opsAiReport.findFirst({ where: { kind: "VEILLE" }, orderBy: { createdAt: "desc" }, select: { payload: true, createdAt: true } }).catch(() => null)
      : null
    const watchAlerts = watch
      ? await import("@/lib/ops/watch").then(async ({ applyDecisions, loadDecisions }) =>
          applyDecisions(((watch.payload as { anomalies?: Parameters<typeof applyDecisions>[0] } | null)?.anomalies ?? []), await loadDecisions()).filter(
            (row) => row.gravite === "haute" && row.etat === "active",
          ),
        )
      : []
    // Marges : seulement avec le droit « Marges brutes ».
    const costs = ctx.canSeeMargins

    // Écarts de caisse vendeur en attente : visibles par la direction et le comptable.
    const cashGaps = { count: 0, shortage: 0, surplus: 0 }
    if (ctx.canFinance || ctx.role === "ADMIN") {
      const pending = await prisma.opsCashMove.groupBy({ by: ["kind"], where: { gapStatus: "PENDING", cancelledAt: null }, _sum: { amountMillimes: true }, _count: true }).catch(() => [])
      for (const row of pending) {
        cashGaps.count += row._count
        if (row.kind === "SHORTAGE") cashGaps.shortage += row._sum.amountMillimes ?? 0
        if (row.kind === "SURPLUS") cashGaps.surplus += row._sum.amountMillimes ?? 0
      }
    }

    // Inventaires dont les écarts attendent une décision.
    const inventoryGaps = ctx.canInventoryAdjust ? await prisma.opsInventory.count({ where: { status: "COUNTED" } }).catch(() => 0) : 0

    return (
      <div className="space-y-7">
        <LiveRefresh seconds={60} />
        {inventoryGaps && canOpenPage(ctx, "/inventaires") ? (
          <Link
            href={`${base}/inventaires?vue=a-decider`}
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-950 ring-1 ring-amber-200 hover:bg-amber-100"
          >
            <span>
              <span className="font-semibold">{inventoryGaps} inventaire(s) avec écart à décider</span> : ajuster le stock ou garder un constat.
            </span>
            <span className="font-semibold">Décider →</span>
          </Link>
        ) : null}
        {cashGaps.count && canOpenPage(ctx, "/tresorerie") ? (
          <Link
            href={`${base}/tresorerie`}
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-950 ring-1 ring-amber-200 hover:bg-amber-100"
          >
            <span>
              <span className="font-semibold">{cashGaps.count} écart(s) de caisse à décider</span> : {formatTnd(cashGaps.shortage)} de manques, {formatTnd(cashGaps.surplus)} d’excès.
            </span>
            <span className="font-semibold">Décider →</span>
          </Link>
        ) : null}
        {watchAlerts.length && canOpenPage(ctx, "/conseiller") ? (
          <Link
            href={`${base}/conseiller?vue=alertes`}
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-900 ring-1 ring-rose-200 hover:bg-rose-100"
          >
            <span>
              <span className="font-semibold">{watchAlerts.length} alerte(s) importante(s)</span> : {watchAlerts.slice(0, 2).map((row) => row.titre).join(" · ")}
              {watchAlerts.length > 2 ? "…" : ""}
            </span>
            <span className="font-semibold">Voir la veille →</span>
          </Link>
        ) : null}

        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-violet-600">
              Pilotage en direct{sellerLabel ? ` · ${sellerLabel}` : ""}
            </p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">Tableau de bord</h1>
            <p className="mt-1.5 flex items-center gap-2 text-sm text-slate-500">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              Mis à jour à {tnTimeLabel(data.now)} · actualisation chaque minute
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {data.scope.seeAll ? (
              <form method="get" className="flex items-center gap-2">
                <select
                  name="seller"
                  aria-label="Vendeur"
                  defaultValue={data.scope.sellerUserId ?? ""}
                  className="block min-h-10 rounded-xl border-0 bg-white px-3 text-sm font-medium text-slate-700 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500"
                >
                  <option value="">Toute l’équipe</option>
                  {data.sellerOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <button type="submit" className={buttonClass("secondary")}>
                  Voir
                </button>
              </form>
            ) : null}
            <IfPage path="/objectifs">
              <Link href={`${base}/objectifs`} className={buttonClass("secondary")}>
                Objectifs
              </Link>
            </IfPage>
            <IfPage path="/indicateurs">
              <Link href={`${base}/indicateurs`} className={buttonClass("primary")}>
                Analyses
              </Link>
            </IfPage>
          </div>
        </header>

        {/* Période choisie : aujourd'hui, hier, 7 jours, ce mois… */}
        <OpsTabs tabs={periodTabs(base || "/", data.period.key, { seller: sp.seller }, "periode", "jour")} />
        <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-violet-600 to-fuchsia-500 p-5 text-white shadow-lg shadow-violet-500/20 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold">{data.period.label}</h2>
            <p className="text-sm text-white/75">{data.period.count} vente(s)</p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            {[
              { label: "Chiffre d’affaires HT", value: dinars(data.period.ht), hint: formatTnd(data.period.ht) },
              ...(costs
                ? [
                    { label: "Marge brute", value: dinars(data.period.gross), hint: data.period.ht > 0 ? `Taux ${formatBp(data.period.grossRateBp)}` : "Aucune vente" },
                    data.period.net != null && net
                      ? {
                          label: "Marge nette",
                          value: dinars(data.period.net),
                          hint: data.period.key === "jour" ? `Après ${dinars(net.dailyFixed)} de charges du jour` : "Après salaires et charges du mois",
                        }
                      : { label: "Marge nette", value: "—", hint: net ? "Au jour ou au mois seulement" : "Réservé direction" },
                  ]
                : [
                    { label: "Ventes", value: String(data.period.count), hint: "Tickets, BL et factures" },
                    { label: "Panier moyen", value: data.period.count ? dinars(Math.round(data.period.ht / data.period.count)) : "—", hint: "HT par vente" },
                  ]),
              { label: "Encaissé", value: dinars(data.period.collected), hint: "Espèces, chèques, virements" },
            ].map((item) => (
              <div key={item.label} className="min-w-0 rounded-2xl bg-white/10 p-3.5 ring-1 ring-inset ring-white/15 backdrop-blur sm:p-4">
                <p className="text-xs font-medium text-white/75">{item.label}</p>
                <p className="mt-1 truncate text-xl font-bold tabular-nums tracking-tight sm:text-2xl">{item.value}</p>
                <p className="mt-0.5 truncate text-[11px] text-white/65">{item.hint}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Mois */}
        <section className="space-y-3">
          <SectionTitle aside={`Jour ${data.dayOfMonth} sur ${data.daysInMonth}`}>
            <span className="capitalize">{monthLabel}</span>
          </SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <GoalTile label="Chiffre d’affaires HT" achieved={data.monthTotals.ht} goal={data.goals.turnover} icon="trend" chip="violet" />
            {costs ? (
              <GoalTile
                label="Marge brute"
                achieved={data.monthTotals.gross}
                goal={data.goals.margin}
                icon="chart"
                chip="emerald"
                hint={`Taux de marge ${formatBp(data.monthTotals.grossRateBp)} · ${data.monthTotals.count} vente(s)`}
              />
            ) : null}
            {!costs ? null : net ? (
              <Tile
                label="Marge nette au fil du mois"
                icon="piggy"
                chip="sky"
                value={dinars(net.netMillimes)}
                tone={net.netMillimes >= 0 ? "good" : "danger"}
                hint={
                  <>
                    Marge brute {dinars(data.monthTotals.gross)} − salaires courus {dinars(net.payrollToDate)}
                    {net.payrollEstimated ? " (estimés)" : ""} − dépenses saisies {dinars(net.expenses)}
                    <br />
                    Seuil : {dinars(net.dailyFixed)} de marge brute par jour pour couvrir les charges
                  </>
                }
              />
            ) : (
              <Tile label="Marge nette" value="Réservé direction" hint="Visible avec le droit « marge nette »" />
            )}
          </div>
        </section>

        {/* Argent et stock */}
        <section className="space-y-3">
          <SectionTitle>Stock, argent et crédits</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Tile
              label="Stock au dépôt"
              icon="box"
              chip="violet"
              value={dinars(data.stock.depotCost)}
              hint={costs ? `Valeur au prix de revient · ${dinars(data.stock.depotSale)} au prix de vente` : "Valeur au prix de vente"}
            />
            <Tile
              label="Stock dans les voitures"
              icon="truck"
              chip="sky"
              value={dinars(data.stock.vanCost)}
              hint={costs ? `${data.stock.vans.length} voiture(s) chargée(s) · ${dinars(data.stock.vanSale)} au prix de vente` : `${data.stock.vans.length} voiture(s) · au prix de vente`}
            />
            <Tile
              label="Argent chez les vendeurs"
              icon="wallet"
              chip="amber"
              value={dinars(data.cashWithSellers)}
              tone={data.cashWithSellers > 0 ? "warn" : "default"}
              hint="Fonds de caisse + ventes en espèces du jour − versements"
            />
            <Tile
              label="Crédits clients"
              icon="card"
              chip="rose"
              value={dinars(data.credit.outstanding)}
              tone={data.credit.overdue > 0 ? "danger" : "default"}
              hint={
                data.credit.overdue > 0 && canOpenPage(ctx, "/echeances") ? (
                  <Link href={`${base}/echeances`} className="font-semibold text-rose-600 hover:underline">
                    {dinars(data.credit.overdue)} en retard · {data.credit.overdueCount} pièce(s)
                  </Link>
                ) : (
                  "Aucun retard de paiement"
                )
              }
            />
          </div>
        </section>

        {/* Vendeurs */}
        <OpsPanel
          title="Vendeurs aujourd’hui"
          description="Ventes, visites, argent en poche et stock chargé dans la voiture."
          actions={
            <IfPage path="/carte">
              <Link href={`${base}/carte`} className="text-sm font-semibold text-violet-700 hover:underline">
                Voir la carte →
              </Link>
            </IfPage>
          }
        >
          {data.sellers.length === 0 ? (
            <p className="text-sm text-slate-500">Aucune activité vendeur aujourd’hui.</p>
          ) : (
            <>
              <ul className="space-y-3 md:hidden">
                {data.sellers.map((seller) => (
                  <li key={seller.id} className="rounded-2xl bg-slate-50 p-3.5">
                    <div className="flex items-center gap-3">
                      <OpsAvatar name={seller.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-slate-900">{seller.name}</p>
                        <p className="text-xs text-slate-500">
                          {seller.lastActivity ? `Dernière action ${tnTimeLabel(seller.lastActivity)}` : "Pas encore d’action"}
                        </p>
                      </div>
                      <p className="text-right font-semibold tabular-nums">{dinars(seller.ht)}</p>
                    </div>
                    <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <dt className="text-slate-500">Visites</dt>
                        <dd className="font-semibold">{seller.planned ? `${seller.visited}/${seller.planned}` : "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">En poche</dt>
                        <dd className="font-semibold">{dinars(seller.cash)}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Voiture</dt>
                        <dd className="font-semibold">{dinars(seller.vanCost)}</dd>
                      </div>
                    </dl>
                  </li>
                ))}
              </ul>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-[0.1em] text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Vendeur</th>
                      <th className="px-3 py-2 text-right font-semibold">CA HT</th>
                      {costs ? <th className="px-3 py-2 text-right font-semibold">Marge</th> : null}
                      <th className="px-3 py-2 text-right font-semibold">Visites</th>
                      <th className="px-3 py-2 text-right font-semibold">En poche</th>
                      <th className="px-3 py-2 text-right font-semibold">Stock voiture</th>
                      <th className="px-3 py-2 text-right font-semibold">Objectif mois</th>
                      <th className="py-2 pl-3 text-right font-semibold">Dernière action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.sellers.map((seller) => (
                      <tr key={seller.id}>
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2.5">
                            <OpsAvatar name={seller.name} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-900">{seller.name}</p>
                              {seller.vanName ? <p className="truncate text-xs text-slate-500">{seller.vanName}</p> : null}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{dinars(seller.ht)}</td>
                        {costs ? <td className={`px-3 py-2.5 text-right tabular-nums ${seller.gross < 0 ? "text-red-700" : ""}`}>{dinars(seller.gross)}</td> : null}
                        <td className="px-3 py-2.5 text-right tabular-nums">{seller.planned ? `${seller.visited}/${seller.planned}` : "—"}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{dinars(seller.cash)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{dinars(seller.vanCost)}</td>
                        <td className="px-3 py-2.5 text-right">
                          {seller.monthGoalBp == null ? (
                            <span className="text-slate-400">—</span>
                          ) : (
                            <OpsBadge tone={seller.monthGoalBp >= 8500 ? "good" : seller.monthGoalBp >= 5000 ? "warn" : "danger"}>
                              {formatBp(seller.monthGoalBp)}
                            </OpsBadge>
                          )}
                        </td>
                        <td className="py-2.5 pl-3 text-right tabular-nums text-slate-600">
                          {seller.lastActivity ? tnTimeLabel(seller.lastActivity) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </OpsPanel>

        {/* Équipe commerciale : brief du mois */}
        {perf && perf.rows.length ? (
          <OpsPanel
            title="Équipe commerciale ce mois"
            description={`${perf.team.sellers} vendeur(s) · ${perf.team.visits} visite(s) · ${Math.round(perf.team.conversionBp / 100)} % avec vente · ${perf.team.newCustomers} nouveau(x) client(s)`}
            actions={
              <IfPage path="/performance">
                <Link href={`${base}/performance`} className="text-sm font-semibold text-violet-700 hover:underline">
                  Performance détaillée →
                </Link>
              </IfPage>
            }
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ...(costs ? [{ label: "Marge brute", value: formatTnd(perf.team.gross), hint: `${(perf.team.marginBp / 100).toFixed(1)} % des ventes` }] : []),
                ...(perf.team.net !== null ? [{ label: "Après salaires vendeurs", value: formatTnd(perf.team.net), hint: "Marge brute − salaires au prorata" }] : []),
                { label: "Clients actifs", value: `${Math.round(perf.team.activationBp / 100)} %`, hint: `${perf.team.activeCustomers} sur ${perf.team.portfolio} · couverture ${Math.round(perf.team.coverageBp / 100)} %` },
                { label: "Crédit en retard", value: formatTnd(perf.team.lateDebt), hint: `sur ${formatTnd(perf.team.debt)} dehors` },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl bg-slate-50 p-3.5">
                  <p className="text-xs font-semibold text-slate-500">{item.label}</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">{item.value}</p>
                  <p className="text-xs text-slate-400">{item.hint}</p>
                </div>
              ))}
            </div>
            <ol className="mt-4 divide-y divide-slate-100">
              {perf.rows.slice(0, 5).map((row, index) => (
                <li key={row.id} className="flex items-center gap-3 py-2.5">
                  <span className="w-5 text-center text-sm font-bold text-slate-400">{index + 1}</span>
                  <OpsAvatar name={row.name} size="sm" />
                  <Link href={`${base}/performance?vendeur=${row.id}`} className="min-w-0 flex-1 truncate font-semibold text-slate-900 hover:text-violet-700">
                    {row.name}
                  </Link>
                  <span className="hidden text-xs text-slate-500 sm:inline">
                    {row.activeCustomers}/{row.portfolio} clients · {row.visits} visites
                  </span>
                  <span className="text-right text-sm tabular-nums">
                    <span className="font-semibold text-slate-900">{formatTnd(row.ht)}</span>
                    {costs ? <span className="block text-xs text-slate-400">marge {(row.marginBp / 100).toFixed(1)} %</span> : null}
                  </span>
                </li>
              ))}
            </ol>
          </OpsPanel>
        ) : null}

        <section className="grid gap-4 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <OpsPanel title="Chiffre d’affaires et marge par jour" description="Mois en cours, heure de Tunis.">
              <LiveMonthChart data={costs ? data.byDay : data.byDay.map((row) => ({ ...row, gross: 0 }))} showGross={costs} />
            </OpsPanel>
          </div>
          <div className="space-y-4 lg:col-span-2">
            <OpsPanel title="Couverture clients" description={`${data.coverage.total} point(s) de vente actifs`}>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-slate-500">Visités à temps</p>
                  <p className="text-xl font-semibold tabular-nums">{formatBp(data.coverage.coverageBp)}</p>
                  <div className="mt-1.5">
                    <OpsProgressBar valueBp={data.coverage.coverageBp} tone={data.coverage.coverageBp >= 7000 ? "good" : "warn"} />
                  </div>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Ont acheté ce mois</p>
                  <p className="text-xl font-semibold tabular-nums">{formatBp(data.coverage.numericBp)}</p>
                  <div className="mt-1.5">
                    <OpsProgressBar valueBp={data.coverage.numericBp} tone={data.coverage.numericBp >= 6000 ? "good" : "warn"} />
                  </div>
                </div>
              </div>
              <ul className="mt-4 flex flex-wrap gap-2 text-xs">
                <li><OpsBadge tone="danger">{data.coverage.overdue} en retard de visite</OpsBadge></li>
                <li><OpsBadge tone="warn">{data.coverage.due} à visiter</OpsBadge></li>
                <li><OpsBadge>{data.coverage.never} jamais visités</OpsBadge></li>
              </ul>
              <IfPage path="/tournees">
                <Link href={`${base}/tournees`} className="mt-3 inline-block text-sm font-semibold text-violet-700 underline">
                  Planifier les tournées →
                </Link>
              </IfPage>
            </OpsPanel>

            <OpsPanel title="Stock par emplacement" description="Valeur au prix de revient.">
              {data.stock.depots.length + data.stock.vans.length === 0 ? (
                <p className="text-sm text-slate-500">Aucun stock enregistré.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {[...data.stock.depots, ...data.stock.vans].map((loc) => (
                    <li key={loc.id} className="flex items-center justify-between gap-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">
                          {loc.name}
                          {loc.plate ? <span className="text-slate-500"> · {loc.plate}</span> : null}
                        </p>
                        <p className="text-xs text-slate-500">
                          {loc.kind === "VAN" ? "Voiture" : loc.kind === "SHOP" ? "Magasin" : "Dépôt"} · {loc.units} unité(s)
                        </p>
                      </div>
                      <p className="font-semibold tabular-nums">{dinars(loc.cost)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </OpsPanel>
          </div>
        </section>
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
