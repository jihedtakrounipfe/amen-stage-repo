import { guardPage } from "@/lib/ops/guard"
import { headers } from "next/headers"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing } from "@/lib/ops/queries"
import { formatTnd } from "@/lib/ops/money"
import { loadInsights } from "@/lib/ops/insights"
import { formatBp } from "@/lib/ops/live"
import { isPeriodKey, periodTabs, type PeriodKey } from "@/lib/ops/periods"
import { prisma } from "@/lib/prisma"
import { creditInsights, periodNet, vanInsights } from "@/lib/ops/analyses-extra"
import { OpsMissing } from "../_components/shell"
import { OpsDataTable } from "../_components/data-table"
import { OpsAvatar, OpsBadge, OpsPageHeader, OpsPanel, OpsProgressBar, OpsStatStrip, OpsTabs } from "../_components/ui"


function dinars(millimes: number) {
  const sign = millimes < 0 ? "-" : ""
  return `${sign}${Math.round(Math.abs(millimes) / 1000).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TND`
}

export default async function IndicatorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await guardPage("/indicateurs")
  const ctx = await getOpsContext()
  if (!ctx.canSell && !ctx.canInsights && !ctx.canObjectives && !ctx.canFinance) {
    return <p className="text-sm text-slate-600">Réservé au pilotage.</p>
  }
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  const sp = await searchParams
  const manager = ctx.canInsights || ctx.canFinance || ctx.role === "ADMIN"
  const period: PeriodKey = manager && isPeriodKey(sp.periode) ? sp.periode : "mois"
  try {
    const [data, users] = await Promise.all([loadInsights(period, ctx), prisma.user.findMany({ select: { id: true, name: true, email: true } })])
    const name = new Map(users.map((user) => [user.id, user.name || user.email || "Vendeur"]))
    const from = new Date(data.from)
    const to = new Date(new Date(data.to).getTime() + 1)
    const showNet = ctx.canSeeNet
    const [credit, vanRows, net] = await Promise.all([
      creditInsights({ sellerUserId: manager ? null : ctx.userId }).catch(() => null),
      manager ? vanInsights(from, to).catch(() => []) : Promise.resolve([]),
      showNet ? periodNet(data.sales.marginMillimes, from, to).catch(() => null) : Promise.resolve(null),
    ])
    const sellers = (manager ? data.sellers : data.sellers.filter((row) => row.sellerUserId === ctx.userId)).sort((a, b) => b.ht - a.ht)
    const bestSeller = Math.max(1, ...sellers.map((row) => row.ht))
    const bestCustomer = Math.max(1, ...data.topCustomers.map((row) => row.ht))

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="chart"
          eyebrow="Pilotage commercial"
          title="Analyses"
          description="Chiffre d’affaires, marge, encaissement, meilleurs clients et vendeurs, couverture des produits."
        />

        {manager ? <OpsTabs tabs={periodTabs(href("/indicateurs"), period)} /> : null}

        <OpsStatStrip
          items={[
            { label: "Chiffre d’affaires HT", value: dinars(data.sales.htMillimes), hint: `${data.sales.pieces} pièce(s)`, icon: "trend", tone: "violet" },
            ...(ctx.canSeeMargins
              ? [{ label: "Marge brute HT", value: dinars(data.sales.marginMillimes), hint: `${formatBp(data.sales.marginBp)} du CA HT (ventes − prix de revient)`, icon: "chart" as const, tone: "emerald" as const }]
              : []),
            ...(net
              ? [
                  {
                    label: "Marge nette",
                    value: dinars(net.net),
                    hint: `− salaires ${dinars(net.payroll)}${net.payrollEstimated ? " (estimés)" : ""} − frais ${dinars(net.expenses)}`,
                    icon: "trend" as const,
                    tone: net.net < 0 ? ("rose" as const) : ("emerald" as const),
                  },
                ]
              : []),
            { label: "Taux d’encaissement", value: formatBp(data.sales.collectionBp), hint: `${dinars(data.sales.paidMillimes)} encaissés`, icon: "coins", tone: "amber" },
            {
              label: "Clients qui ont acheté",
              value: `${data.coverage.buyers}/${data.coverage.customers}`,
              hint: `${formatBp(data.coverage.buyerRateBp)} · ${data.coverage.visited} visités`,
              icon: "users",
              tone: "sky",
            },
          ]}
        />

        {credit ? (
          <OpsPanel
            title={manager ? "Crédits clients" : "Mes crédits clients"}
            description="Ce qui reste dû aujourd’hui (factures, BL non facturés, tickets), quel que soit la période choisie."
            icon="wallet"
            tone={credit.lateBp > 3000 ? "rose" : "amber"}
          >
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-slate-50 px-3 py-2.5">
                <p className="text-xs text-slate-500">Encours</p>
                <p className="text-lg font-bold tabular-nums text-slate-900">{dinars(credit.total)}</p>
                <p className="text-xs text-slate-400">{credit.customers} client(s)</p>
              </div>
              <div className="rounded-xl bg-rose-50 px-3 py-2.5">
                <p className="text-xs text-rose-700">Échu (en retard)</p>
                <p className="text-lg font-bold tabular-nums text-rose-800">{dinars(credit.late)}</p>
                <p className="text-xs text-rose-600">{formatBp(credit.lateBp)} de l’encours</p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2.5">
                <p className="text-xs text-slate-500">Délai moyen d’encaissement</p>
                <p className="text-lg font-bold tabular-nums text-slate-900">{credit.dsoDays != null ? `${credit.dsoDays} j` : "—"}</p>
                <p className="text-xs text-slate-400">encours ÷ ventes par jour (90 j)</p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2.5">
                <p className="text-xs text-slate-500">Ancienneté</p>
                <div className="mt-1 flex h-2.5 overflow-hidden rounded-full bg-slate-200">
                  {(["0-30", "31-60", "61-90", "90+"] as const).map((key, index) => (
                    <span
                      key={key}
                      className={["bg-emerald-500", "bg-amber-400", "bg-orange-500", "bg-rose-600"][index]}
                      style={{ width: `${credit.total ? (credit.buckets[key] * 100) / credit.total : 0}%` }}
                      title={`${key} j : ${dinars(credit.buckets[key])}`}
                    />
                  ))}
                </div>
                <p className="mt-1 text-[11px] leading-4 text-slate-500">
                  0-30 j {dinars(credit.buckets["0-30"])} · 31-60 {dinars(credit.buckets["31-60"])} · 61-90 {dinars(credit.buckets["61-90"])} ·{" "}
                  <span className="font-semibold text-rose-700">+90 {dinars(credit.buckets["90+"])}</span>
                </p>
              </div>
            </div>
            <div className={`mt-4 grid gap-4 ${manager ? "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : ""}`}>
              <div>
                <p className="text-sm font-semibold text-slate-900">Clients à suivre</p>
                <ul className="mt-2 divide-y divide-slate-100 text-sm">
                  {credit.top.map((row) => (
                    <li key={row.id} className="flex items-start justify-between gap-3 py-2">
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-slate-800">{row.name}</span>
                        <span className="block text-xs text-slate-400">
                          {[row.place, `plus ancienne ${row.oldestDays} j`, row.lastPaymentDays != null ? `dernier paiement il y a ${row.lastPaymentDays} j` : "aucun paiement sur 90 j"].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block font-semibold tabular-nums">{dinars(row.open)}</span>
                        {row.late ? <span className="block text-xs font-semibold tabular-nums text-rose-700">échu {dinars(row.late)}</span> : null}
                        {row.overLimit ? <OpsBadge tone="danger">plafond dépassé</OpsBadge> : null}
                      </span>
                    </li>
                  ))}
                  {!credit.top.length ? <li className="py-2 text-slate-400">Aucun crédit en cours.</li> : null}
                </ul>
              </div>
              {manager ? (
                <div>
                  <p className="text-sm font-semibold text-slate-900">Par vendeur</p>
                  <ul className="mt-2 divide-y divide-slate-100 text-sm">
                    {credit.sellers.map((row) => (
                      <li key={row.id} className="flex justify-between gap-3 py-2">
                        <span className="truncate text-slate-700">
                          {row.name} <span className="text-xs text-slate-400">· {row.customers} client(s)</span>
                        </span>
                        <span className="shrink-0 text-right tabular-nums">
                          {dinars(row.open)}
                          {row.late ? <span className="block text-xs font-semibold text-rose-700">échu {dinars(row.late)}</span> : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </OpsPanel>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-2">
          <OpsPanel title="Classement des vendeurs" icon="users" description="Chiffre d’affaires et marge de la période.">
            {sellers.length === 0 ? (
              <p className="text-sm text-slate-500">Aucune vente sur la période.</p>
            ) : (
              <ul className="space-y-4">
                {sellers.map((row, index) => (
                  <li key={row.sellerUserId}>
                    <div className="flex items-center gap-3">
                      <span className="w-5 text-center text-sm font-bold text-slate-400">{index + 1}</span>
                      <OpsAvatar name={name.get(row.sellerUserId) || "V"} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="truncate font-semibold text-slate-900">{name.get(row.sellerUserId) || "Vendeur"}</p>
                          <p className="font-semibold tabular-nums text-slate-900">{dinars(row.ht)}</p>
                        </div>
                        <div className="mt-1.5">
                          <OpsProgressBar valueBp={Math.round((row.ht * 10_000) / bestSeller)} />
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {ctx.canSeeMargins ? `Marge ${dinars(row.margin)} · ${formatBp(row.marginBp)} · ` : ""}
                          {row.docs} vente(s)
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </OpsPanel>

          <OpsPanel title="Meilleurs clients" icon="trend" tone="emerald" description="Les 10 clients qui achètent le plus sur la période.">
            {data.topCustomers.length === 0 ? (
              <p className="text-sm text-slate-500">Aucune vente client sur la période.</p>
            ) : (
              <ul className="space-y-3">
                {data.topCustomers.map((row, index) => (
                  <li key={row.id} className="flex items-center gap-3">
                    <span className="w-5 text-center text-sm font-bold text-slate-400">{index + 1}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate font-semibold text-slate-900">{row.name}</p>
                        <p className="font-semibold tabular-nums text-slate-900">{dinars(row.ht)}</p>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${(row.ht * 100) / bestCustomer}%` }} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {row.city || "—"} · {row.docs} achat(s){ctx.canSeeMargins ? ` · marge ${dinars(row.margin)}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </OpsPanel>
        </div>

        <OpsDataTable
          title="Couverture des produits"
          description="Part des clients actifs qui ont acheté chaque article sur la période."
          empty="Aucune vente sur la période."
          rows={data.products.map((row) => ({ ...row, id: row.productId }))}
          search={(row) => row.name}
          columns={[
            { key: "name", header: "Article", cell: (row) => <span className="font-semibold text-slate-900">{row.name}</span> },
            {
              key: "coverage",
              header: "Clients",
              cell: (row) => (
                <div className="min-w-[140px]">
                  <div className="flex justify-between text-xs">
                    <span>{row.buyers} client(s)</span>
                    <span className="font-semibold">{formatBp(row.coverageBp)}</span>
                  </div>
                  <div className="mt-1">
                    <OpsProgressBar valueBp={row.coverageBp} tone={row.coverageBp >= 5000 ? "good" : row.coverageBp >= 2000 ? "accent" : "warn"} />
                  </div>
                </div>
              ),
            },
            { key: "qty", header: "Unités", className: "text-right tabular-nums", cell: (row) => row.qty },
            ...(ctx.canSeeMargins ? [{ key: "margin", header: "Marge", className: "text-right tabular-nums", cell: (row: { marginMillimes: number }) => formatTnd(row.marginMillimes) }] : []),
          ]}
        />

        {manager && vanRows.length ? (
          <OpsDataTable
            title="Voitures"
            description="Ce que chaque voiture a vendu sur la période, son rendement et ce qu’elle transporte. Kilomètres d’après les relevés de départ et de retour des tournées."
            rows={vanRows}
            empty="Aucune voiture."
            search={(row) => `${row.name} ${row.plate ?? ""} ${row.seller ?? ""}`}
            columns={[
              {
                key: "name",
                header: "Voiture",
                cell: (row) => (
                  <div>
                    <p className="font-semibold text-slate-900">
                      {row.name}
                      {!row.active ? <span className="ml-1 text-xs font-normal text-slate-400">(inactive)</span> : null}
                    </p>
                    <p className="text-xs text-slate-500">{[row.plate || "sans matricule", row.seller].filter(Boolean).join(" · ")}</p>
                  </div>
                ),
              },
              {
                key: "ht",
                header: "Ventes HT",
                className: "text-right",
                cell: (row) => (
                  <div className="text-right">
                    <p className="font-semibold tabular-nums">{dinars(row.ht)}</p>
                    <p className="text-xs text-slate-400">
                      {row.sales} vente(s) · panier {dinars(row.basket)}
                    </p>
                  </div>
                ),
              },
              ...(ctx.canSeeMargins
                ? [
                    {
                      key: "gross",
                      header: "Marge brute HT",
                      className: "text-right",
                      cell: (row: (typeof vanRows)[number]) => (
                        <div className="text-right">
                          <p className="tabular-nums">{dinars(row.gross)}</p>
                          <p className="text-xs text-slate-400">{formatBp(row.marginBp)}</p>
                          {ctx.canFinance && row.charges ? (
                            <p className={`text-xs tabular-nums ${row.afterCharges < 0 ? "text-rose-600" : "text-emerald-700"}`}>
                              − frais {dinars(row.charges)} = {dinars(row.afterCharges)}
                            </p>
                          ) : null}
                        </div>
                      ),
                    },
                  ]
                : []),
              { key: "customers", header: "Clients servis", className: "text-right tabular-nums", hideOnMobile: true, cell: (row) => `${row.customers}` },
              {
                key: "km",
                header: "Route",
                hideOnMobile: true,
                className: "text-right",
                cell: (row) => (
                  <div className="text-right text-xs text-slate-500">
                    <p className="text-sm text-slate-800 tabular-nums">{row.km ? `${row.km.toLocaleString("fr-FR")} km` : "pas de relevé"}</p>
                    <p>
                      {row.days} jour(s){row.htPer100Km != null ? ` · ${dinars(row.htPer100Km)} / 100 km` : ""}
                    </p>
                  </div>
                ),
              },
              ...(ctx.canSeeMargins
                ? [
                    {
                      key: "stock",
                      header: "À bord / manquants",
                      hideOnMobile: true,
                      className: "text-right",
                      cell: (row: (typeof vanRows)[number]) => (
                        <div className="text-right text-xs">
                          <p className="text-sm tabular-nums text-slate-800">{dinars(row.stockValue)}</p>
                          {row.missingValue ? <p className="font-semibold text-rose-700">manquants {dinars(row.missingValue)}</p> : <p className="text-slate-400">aucun manquant</p>}
                        </div>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        ) : null}

        <div className="grid gap-6 lg:grid-cols-2">
          <OpsPanel title="Stock dans les voitures" icon="truck" tone="sky" flush>
            <ul className="divide-y divide-slate-100 border-t border-slate-100">
              {data.vans.length === 0 ? <li className="px-5 py-4 text-sm text-slate-500">Aucune voiture.</li> : null}
              {data.vans.map((van) => (
                <li key={van.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{van.name}</p>
                    <p className="text-xs text-slate-500">
                      {van.plate || "Sans matricule"} · {van.units} pièce(s)
                    </p>
                  </div>
                  <p className="font-semibold tabular-nums">{formatTnd(van.valueMillimes)}</p>
                </li>
              ))}
            </ul>
          </OpsPanel>

          {ctx.canFinance || ctx.canPurchases ? (
            <OpsPanel title="Fournisseurs de la période" icon="bank" tone="amber" flush>
              <ul className="divide-y divide-slate-100 border-t border-slate-100">
                {data.suppliers.length === 0 ? <li className="px-5 py-4 text-sm text-slate-500">Aucun achat sur la période.</li> : null}
                {data.suppliers.map((row) => (
                  <li key={row.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <div>
                      <p className="font-semibold text-slate-900">{row.name}</p>
                      <p className="text-xs text-slate-500">Achats {formatTnd(row.ht)}</p>
                    </div>
                    {row.open > 0 ? <OpsBadge tone="warn">Reste {formatTnd(row.open)}</OpsBadge> : <OpsBadge tone="good">Soldé</OpsBadge>}
                  </li>
                ))}
              </ul>
            </OpsPanel>
          ) : null}
        </div>
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
