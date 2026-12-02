import { guardPage } from "@/lib/ops/guard"
import { creditInsights } from "@/lib/ops/analyses-extra"
import Link from "next/link"
import { headers } from "next/headers"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing } from "@/lib/ops/queries"
import { formatBp } from "@/lib/ops/live"
import { isPeriodKey, periodTabs, type PeriodKey } from "@/lib/ops/periods"
import { loadSellerPerformance, type SellerPerf } from "@/lib/ops/performance"
import { OpsMissing } from "../_components/shell"
import { OpsDataTable } from "../_components/data-table"
import { OpsAvatar, OpsBadge, OpsCard, OpsEmptyState, OpsPageHeader, OpsPanel, OpsStatStrip, OpsTabs } from "../_components/ui"

function dinars(millimes: number) {
  return `${Math.round(millimes / 1000).toLocaleString("fr-FR")} TND`
}

/** Points d'attention lisibles, sans jargon, à partir des chiffres du vendeur. */
function attention(row: SellerPerf) {
  const notes: Array<{ tone: "good" | "warn" | "danger"; text: string }> = []
  if (row.portfolio > 0 && row.coverageBp < 5000) notes.push({ tone: "warn", text: `Seulement ${formatBp(row.coverageBp)} de ses clients visités sur la période.` })
  if (row.visits >= 10 && row.conversionBp < 4000) notes.push({ tone: "warn", text: `Peu de visites transformées en vente (${formatBp(row.conversionBp)}).` })
  if (row.lateDebt > 0) notes.push({ tone: "danger", text: `${dinars(row.lateDebt)} de crédit en retard chez ${row.riskyCustomers} client(s).` })
  if (row.gpsCheckedBp !== null && row.gpsCheckedBp < 7000) notes.push({ tone: "warn", text: `${formatBp(10_000 - row.gpsCheckedBp)} des passages pointés loin du client (GPS).` })
  if (row.ht > 0 && row.marginBp < 800) notes.push({ tone: "warn", text: `Marge faible (${formatBp(row.marginBp)}) : remises ou mauvais prix de revient ?` })
  if (row.net !== null && row.net < 0) notes.push({ tone: "danger", text: "La marge ne couvre pas encore son salaire sur la période." })
  if (row.newCustomers > 0) notes.push({ tone: "good", text: `${row.newCustomers} nouveau(x) point(s) de vente ouvert(s).` })
  if (row.activationBp >= 7000) notes.push({ tone: "good", text: `${formatBp(row.activationBp)} de son portefeuille a acheté : très bon.` })
  return notes
}

export default async function PerformancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await guardPage("/performance")
  const ctx = await getOpsContext()
  if (!ctx.canSell && !ctx.canInsights && !ctx.canObjectives && ctx.role !== "ADMIN") {
    return <p className="text-sm text-slate-600">Réservé à l’équipe commerciale et à la direction.</p>
  }
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  const sp = await searchParams
  const period: PeriodKey = isPeriodKey(sp.periode) ? sp.periode : "mois"
  try {
    const { rows, team, vans, showNet, showGross, seeAll, range } = await loadSellerPerformance(ctx, period)
    const selected = rows.find((row) => row.id === sp.vendeur) ?? (!seeAll ? rows[0] : undefined)
    // Crédits des clients du vendeur ouvert (ce qui reste dû aujourd’hui).
    const sellerCredit = selected ? await creditInsights({ sellerUserId: selected.id }).catch(() => null) : null
    const base = href("/performance")
    const params = sp.vendeur ? { vendeur: sp.vendeur } : {}

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="trend"
          eyebrow="Pilotage"
          title={seeAll ? "Performance commerciale" : "Ma performance"}
          description="Ventes, marges, encaissements, clients actifs, couverture, visites et qualité du crédit, vendeur par vendeur."
        />

        <OpsTabs tabs={periodTabs(base, period, params, "periode", "mois")} />

        <OpsStatStrip
          items={[
            { label: "Ventes TTC", value: dinars(team.ttc), hint: `HT ${dinars(team.ht)} · ${team.sales} vente(s) · ${range.label.toLowerCase()}`, icon: "cart", tone: "violet" },
            showGross
              ? {
                  label: showNet ? "Marge nette" : "Marge brute HT",
                  value: dinars(showNet && team.net !== null ? team.net : team.gross),
                  hint: showNet
                    ? `Brute HT ${dinars(team.gross)} (${formatBp(team.marginBp)}) − salaires − frais voitures ${dinars((team.vanCost ?? 0) + (team.vanCostUnassigned ?? 0))}`
                    : `${formatBp(team.marginBp)} du CA HT`,
                  icon: "trend",
                  tone: "emerald",
                }
              : { label: "Visites", value: String(team.visits), hint: `${formatBp(team.conversionBp)} avec vente`, icon: "pin", tone: "emerald" },
            { label: "Encaissé", value: dinars(team.collected), hint: team.lateDebt > 0 ? `${dinars(team.lateDebt)} en retard` : "Aucun retard", icon: "coins", tone: team.lateDebt > 0 ? "amber" : "sky" },
            {
              label: "Clients actifs",
              value: formatBp(team.activationBp),
              hint: `${team.activeCustomers} sur ${team.portfolio} · couverture ${formatBp(team.coverageBp)}`,
              icon: "users",
              tone: "sky",
            },
          ]}
        />

        {rows.length === 0 ? (
          <OpsEmptyState icon="trend" title="Aucune activité sur la période" text="Choisissez une autre période ou attendez les premières ventes." />
        ) : seeAll ? (
          <OpsDataTable
            title="Vendeurs"
            description={`${team.visits} visite(s) · ${formatBp(team.conversionBp)} transformées en vente · ${team.newCustomers} client(s) créé(s) dont ${team.newComplete} complet(s) et ${team.newBuyers} déjà acheteur(s)`}
            rows={rows}
            empty="Aucun vendeur actif sur la période."
            search={(row) => row.name}
            columns={[
              {
                key: "name",
                header: "Vendeur",
                cell: (row) => (
                  <Link href={`${base}?${new URLSearchParams({ periode: period, vendeur: row.id })}`} className="flex items-center gap-2.5 hover:text-violet-700">
                    <OpsAvatar name={row.name} size="sm" />
                    <span className="font-semibold text-slate-900">{row.name}</span>
                  </Link>
                ),
              },
              {
                key: "ttc",
                header: "Ventes TTC",
                className: "text-right",
                cell: (row) => (
                  <div className="text-right">
                    <p className="font-semibold tabular-nums">{dinars(row.ttc)}</p>
                    <p className="text-xs text-slate-400">
                      HT {dinars(row.ht)} · {row.sales} vente(s)
                    </p>
                  </div>
                ),
              },
              ...(showGross ? [{
                key: "margin",
                header: showNet ? "Marge brute / nette" : "Marge brute",
                className: "text-right",
                cell: (row) => (
                  <div className="text-right">
                    <p className="tabular-nums">
                      {dinars(row.gross)} <span className="text-xs text-slate-400">{formatBp(row.marginBp)}</span>
                    </p>
                    {row.net !== null ? (
                      <p className={`text-xs tabular-nums ${row.net < 0 ? "text-rose-600" : "text-emerald-700"}`} title={`Salaire ${dinars(row.cost ?? 0)} · frais voiture ${dinars(row.vanCost ?? 0)}`}>
                        net {dinars(row.net)}
                      </p>
                    ) : null}
                  </div>
                ),
              }] : []),
              { key: "collected", header: "Encaissé", className: "text-right tabular-nums", hideOnMobile: true, cell: (row) => dinars(row.collected) },
              {
                key: "customers",
                header: "Clients actifs",
                cell: (row) => (
                  <div>
                    <p className="tabular-nums">
                      {row.activeCustomers}/{row.portfolio} <span className="text-xs text-slate-400">{formatBp(row.activationBp)}</span>
                    </p>
                    <p className="text-xs text-slate-400">couverture {formatBp(row.coverageBp)}</p>
                  </div>
                ),
              },
              {
                key: "opened",
                header: "Clients créés",
                cell: (row) =>
                  row.newCustomers ? (
                    <div>
                      <p className="font-semibold tabular-nums">{row.newCustomers}</p>
                      <p className="text-xs text-slate-400">
                        {row.newDetail.complete} complet(s) · {row.newDetail.buyers} acheteur(s)
                      </p>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  ),
              },
              {
                key: "touched",
                header: "Clients touchés",
                hideOnMobile: true,
                cell: (row) => (
                  <div className="text-xs leading-5 text-slate-500">
                    <p>
                      <span className="font-semibold text-slate-800 tabular-nums">{row.touched.invoice}</span> facture · <span className="font-semibold text-slate-800 tabular-nums">{row.touched.delivery}</span> BL ·{" "}
                      <span className="font-semibold text-slate-800 tabular-nums">{row.touched.ticket}</span> ticket
                    </p>
                    <p>
                      <span className="font-semibold text-slate-800 tabular-nums">{row.touched.visited}</span> visité(s) dont {row.touched.visitedNoSale} sans achat
                    </p>
                  </div>
                ),
              },
              {
                key: "visits",
                header: "Visites",
                hideOnMobile: true,
                cell: (row) => (
                  <div>
                    <p className="tabular-nums">
                      {row.visits} <span className="text-xs text-slate-400">({row.visitsPerDay}/jour)</span>
                    </p>
                    <p className="text-xs text-slate-400">{formatBp(row.conversionBp)} avec vente</p>
                  </div>
                ),
              },
              {
                key: "km",
                header: "Rendement / 100 km",
                hideOnMobile: true,
                className: "text-right",
                cell: (row) =>
                  row.km > 0 ? (
                    <div className="text-right">
                      <p className="font-semibold tabular-nums">{dinars(row.htPer100 ?? 0)}</p>
                      <p className="text-xs text-slate-400">
                        {row.km.toLocaleString("fr-FR")} km{row.grossPer100 != null ? ` · marge ${dinars(row.grossPer100)}` : ""}
                      </p>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">Pas de relevé</span>
                  ),
              },
              {
                key: "risk",
                header: "Crédit",
                cell: (row) =>
                  row.lateDebt > 0 ? (
                    <OpsBadge tone="danger">{dinars(row.lateDebt)} en retard</OpsBadge>
                  ) : row.debt > 0 ? (
                    <OpsBadge tone="warn">{dinars(row.debt)} dehors</OpsBadge>
                  ) : (
                    <OpsBadge tone="good">À jour</OpsBadge>
                  ),
              },
            ]}
          />
        ) : null}

        {seeAll && vans.length ? (
          <OpsDataTable
            title="Voitures : rendement par kilomètre"
            description={`Ventes faites depuis chaque voiture et kilomètres relevés au départ et au retour des tournées · ${range.label.toLowerCase()}. Équipe : ${team.km.toLocaleString("fr-FR")} km${team.htPer100 != null ? ` · ${dinars(team.htPer100)} de ventes pour 100 km` : ""}.`}
            empty="Aucune tournée avec relevé de compteur."
            rows={vans}
            searchable={false}
            columns={[
              {
                key: "v",
                header: "Voiture",
                cell: (van) => (
                  <div>
                    <p className="font-semibold text-slate-900">{van.name}</p>
                    <p className="text-xs text-slate-500">{[van.plate, `${van.tours} tournée(s)`].filter(Boolean).join(" · ")}</p>
                  </div>
                ),
              },
              { key: "km", header: "Km", className: "text-right tabular-nums", cell: (van) => van.km.toLocaleString("fr-FR") },
              {
                key: "ttc",
                header: "Ventes TTC",
                className: "text-right",
                cell: (van) => (
                  <div className="text-right">
                    <p className="font-semibold tabular-nums">{dinars(van.ttc)}</p>
                    <p className="text-xs text-slate-400">HT {dinars(van.ht)}</p>
                  </div>
                ),
              },
              { key: "r", header: "Ventes / 100 km", className: "text-right", cell: (van) => <span className="font-semibold tabular-nums">{van.htPer100 != null ? dinars(van.htPer100) : "—"}</span> },
              ...(showGross
                ? [{ key: "g", header: "Marge / 100 km", className: "text-right tabular-nums", cell: (van: (typeof vans)[number]) => (van.grossPer100 != null ? dinars(van.grossPer100) : "—") }]
                : []),
            ]}
          />
        ) : null}

        {selected ? (
          <OpsPanel
            title={selected.name}
            description={`Détail · ${range.label.toLowerCase()}`}
            icon="users"
            tone="violet"
          >
            <div className="space-y-5">
              <OpsStatStrip
                items={[
                  { label: "Ventes TTC", value: dinars(selected.ttc), hint: `HT ${dinars(selected.ht)} · ${selected.sales} vente(s) · panier HT ${dinars(selected.basket)}`, icon: "cart", tone: "violet" },
                  showGross
                    ? {
                        label: selected.net !== null ? "Marge nette" : "Marge brute",
                        value: dinars(selected.net ?? selected.gross),
                        hint:
                          selected.net !== null
                            ? `Brute HT ${dinars(selected.gross)} (${formatBp(selected.marginBp)}) − salaire ${dinars(selected.cost ?? 0)} − frais voiture ${dinars(selected.vanCost ?? 0)}`
                            : `Brute HT ${dinars(selected.gross)} (${formatBp(selected.marginBp)})`,
                        icon: "trend",
                        tone: selected.net !== null && selected.net < 0 ? "rose" : "emerald",
                      }
                    : { label: "Encaissé", value: dinars(selected.collected), hint: selected.lateDebt ? `${dinars(selected.lateDebt)} en retard` : "Aucun retard", icon: "coins", tone: "emerald" },
                  {
                    label: "Visites",
                    value: String(selected.visits),
                    hint: `${selected.visitsPerDay}/jour · ${formatBp(selected.conversionBp)} avec vente${selected.gpsCheckedBp !== null ? ` · GPS ok ${formatBp(selected.gpsCheckedBp)}` : ""}`,
                    icon: "pin",
                    tone: "sky",
                  },
                  {
                    label: "Clients",
                    value: `${selected.activeCustomers}/${selected.portfolio}`,
                    hint: `couverture ${formatBp(selected.coverageBp)} · ${selected.newCustomers} nouveau(x)`,
                    icon: "users",
                    tone: "amber",
                  },
                ]}
              />
              {attention(selected).length ? (
                <ul className="space-y-1.5">
                  {attention(selected).map((note) => (
                    <li
                      key={note.text}
                      className={`rounded-xl px-3 py-2 text-sm ${
                        note.tone === "good" ? "bg-emerald-50 text-emerald-800" : note.tone === "danger" ? "bg-rose-50 text-rose-800" : "bg-amber-50 text-amber-900"
                      }`}
                    >
                      {note.text}
                    </li>
                  ))}
                </ul>
              ) : null}
              {sellerCredit ? (
                <OpsCard className="p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">Crédits de ses clients (aujourd’hui)</p>
                    <p className="text-xs text-slate-500">
                      Encours <b className="text-slate-800">{dinars(sellerCredit.total)}</b> · échu{" "}
                      <b className={sellerCredit.late ? "text-rose-700" : "text-slate-800"}>{dinars(sellerCredit.late)}</b> ({formatBp(sellerCredit.lateBp)}) ·{" "}
                      {sellerCredit.customers} client(s){sellerCredit.dsoDays != null ? ` · encaissement moyen ${sellerCredit.dsoDays} j` : ""}
                    </p>
                  </div>
                  <ul className="mt-2 divide-y divide-slate-100 text-sm">
                    {sellerCredit.top.map((row) => (
                      <li key={row.id} className="flex items-start justify-between gap-3 py-2">
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-slate-800">{row.name}</span>
                          <span className="block text-xs text-slate-400">
                            plus ancienne {row.oldestDays} j · {row.lastPaymentDays != null ? `dernier paiement il y a ${row.lastPaymentDays} j` : "aucun paiement sur 90 j"}
                          </span>
                        </span>
                        <span className="shrink-0 text-right tabular-nums">
                          {dinars(row.open)}
                          {row.late ? <span className="block text-xs font-semibold text-rose-700">échu {dinars(row.late)}</span> : null}
                          {row.overLimit ? <OpsBadge tone="danger">plafond dépassé</OpsBadge> : null}
                        </span>
                      </li>
                    ))}
                    {!sellerCredit.top.length ? <li className="py-2 text-slate-400">Aucun crédit en cours.</li> : null}
                  </ul>
                </OpsCard>
              ) : null}
              <div className="grid gap-4 md:grid-cols-2">
                <OpsCard className="p-4">
                  <p className="text-sm font-semibold text-slate-900">Clients touchés sur la période</p>
                  <dl className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                    {[
                      ["Par une facture", selected.touched.invoice],
                      ["Par un BL", selected.touched.delivery],
                      ["Par un ticket", selected.touched.ticket],
                      ["Visités", selected.touched.visited],
                      ["Visités sans achat", selected.touched.visitedNoSale],
                      ["Touchés en tout", selected.touched.any],
                    ].map(([label, value]) => (
                      <div key={label as string} className="rounded-xl bg-slate-50 px-3 py-2">
                        <dt className="text-xs text-slate-500">{label}</dt>
                        <dd className="text-lg font-bold tabular-nums text-slate-900">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </OpsCard>
                <OpsCard className="p-4">
                  <p className="text-sm font-semibold text-slate-900">Clients créés : {selected.newCustomers}</p>
                  {selected.newCustomers ? (
                    <>
                      <p className="mt-1 text-xs text-slate-500">
                        {selected.newDetail.complete} fiche(s) complète(s) · {selected.newDetail.gps} avec GPS · {selected.newDetail.phone} avec téléphone · {selected.newDetail.docs} avec pièces ·{" "}
                        {selected.newDetail.fiscal} avec MF ou CIN · <span className="font-semibold text-emerald-700">{selected.newDetail.buyers} ont déjà acheté</span>
                      </p>
                      <ul className="mt-2 max-h-72 divide-y divide-slate-100 overflow-y-auto text-sm">
                        {selected.newList.map((row) => (
                          <li key={row.id} className="flex items-start justify-between gap-3 py-2">
                            <span className="min-w-0">
                              <span className="block truncate font-medium text-slate-800">{row.name}</span>
                              <span className="block text-xs text-slate-400">
                                {new Date(row.openedAt).toLocaleDateString("fr-FR")}
                                {row.place ? ` · ${row.place}` : ""}
                                {" · "}
                                {[row.gps ? "GPS" : "sans GPS", row.phone ? "tél." : "sans tél.", row.docs ? `${row.docs} pièce(s)` : "sans pièce"].join(" · ")}
                              </span>
                            </span>
                            <span className="flex shrink-0 flex-col items-end gap-1">
                              <OpsBadge tone={row.complete ? "good" : "warn"}>{row.complete ? "complet" : "à compléter"}</OpsBadge>
                              {row.boughtHt > 0 ? <span className="text-xs font-semibold tabular-nums text-emerald-700">{dinars(row.boughtHt)}</span> : <span className="text-xs text-slate-400">pas d’achat</span>}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <p className="mt-2 text-sm text-slate-400">Aucun client créé sur la période.</p>
                  )}
                </OpsCard>
                <OpsCard className="p-4">
                  <p className="text-sm font-semibold text-slate-900">Articles les plus vendus</p>
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {selected.topProducts.map((product) => (
                      <li key={product.name} className="flex justify-between gap-3">
                        <span className="truncate text-slate-700">{product.name}</span>
                        <span className="shrink-0 tabular-nums text-slate-500">
                          {product.qty} u. · {dinars(product.ht)}
                        </span>
                      </li>
                    ))}
                    {!selected.topProducts.length ? <li className="text-slate-400">—</li> : null}
                  </ul>
                </OpsCard>
                <OpsCard className="p-4">
                  <p className="text-sm font-semibold text-slate-900">Meilleurs clients</p>
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {selected.topCustomers.map((customer) => (
                      <li key={customer.name} className="flex justify-between gap-3">
                        <span className="truncate text-slate-700">{customer.name}</span>
                        <span className="shrink-0 tabular-nums text-slate-500">{dinars(customer.ht)}</span>
                      </li>
                    ))}
                    {!selected.topCustomers.length ? <li className="text-slate-400">—</li> : null}
                  </ul>
                </OpsCard>
              </div>
            </div>
          </OpsPanel>
        ) : null}
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
