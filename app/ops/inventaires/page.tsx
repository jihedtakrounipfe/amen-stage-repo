import { guardPage } from "@/lib/ops/guard"
import Link from "next/link"
import { headers } from "next/headers"
import type { OpsActivity } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing } from "@/lib/ops/queries"
import { formatTnd } from "@/lib/ops/money"
import { formatUnits, valueOf } from "@/lib/ops/packaging"
import { STOCK_ACTIVITIES } from "@/lib/ops/activities"
import { inventoryLocationWhere } from "@/lib/ops/inventory"
import { canDecideOwn, decisionsFor, INVENTORY_DECISIONS, INVENTORY_SCOPES, INVENTORY_STATUS, inventorySummary, lineGap } from "@/lib/ops/inventory-math"
import { cancelInventoryAction, createInventoryAction, decideInventoryAction } from "@/app/actions/ops-inventory"
import { OpsMissing } from "../_components/shell"
import { OpsBadge, OpsEmptyState, OpsPageHeader, OpsPanel, OpsStatStrip, OpsTabs } from "../_components/ui"
import { OpsDrawer } from "../_components/drawer"
import { Field, FieldGrid, OpsForm, fieldClass } from "../_components/form"
import { CountDesk } from "./count-desk"
import { PrintButton } from "./print-button"

const KIND_LABEL: Record<string, string> = { DEPOT: "Dépôt", VAN: "Voiture", SHOP: "Magasin" }
const VIEWS = [
  { value: "en-cours", label: "À compter", status: ["COUNTING"] },
  { value: "a-decider", label: "Écarts à décider", status: ["COUNTED"] },
  { value: "termines", label: "Terminés", status: ["CLOSED", "CANCELLED"] },
] as const

function when(date: Date) {
  return date.toLocaleString("fr-FR", { timeZone: "Africa/Tunis", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
}

export default async function InventairesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await guardPage("/inventaires")
  const ctx = await getOpsContext()
  if (!ctx.canInventory && !ctx.canInventoryAdjust) return <p className="text-sm text-slate-600">Réservé aux contrôleurs et à la direction.</p>
  const host = (await headers()).get("host")
  const base = opsHref("/inventaires", isOpsPublicHost(host))
  const sp = await searchParams

  try {
    const locations = await prisma.opsLocation.findMany({ where: inventoryLocationWhere(ctx), orderBy: [{ kind: "asc" }, { name: "asc" }] })
    // Les décideurs voient tous les inventaires ; un contrôleur, ceux de ses emplacements.
    const scopeWhere = ctx.canInventoryAdjust || ctx.seeAllStock || ctx.role === "ADMIN" ? {} : { locationId: { in: locations.map((row) => row.id) } }

    if (sp.id) return await Detail({ id: sp.id, base, ctx, scopeWhere })

    const view = VIEWS.find((row) => row.value === sp.vue) ?? VIEWS[0]
    const since30 = new Date(Date.now() - 30 * 86_400_000)
    const since90 = new Date(Date.now() - 90 * 86_400_000)
    const [counts, inventories, recent, products] = await Promise.all([
      prisma.opsInventory.groupBy({ by: ["status"], where: scopeWhere, _count: true }),
      prisma.opsInventory.findMany({
        where: { ...scopeWhere, status: { in: [...view.status] } },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: { location: true, lines: { select: { expectedQty: true, countedQty: true, unitsPerCarton: true, costMillimes: true, sellMillimes: true } } },
      }),
      prisma.opsInventory.findMany({
        where: { ...scopeWhere, createdAt: { gte: since90 }, status: { in: ["COUNTED", "CLOSED"] } },
        select: { locationId: true, sellerUserId: true, createdAt: true, lines: { select: { productId: true, expectedQty: true, countedQty: true, unitsPerCarton: true, costMillimes: true, sellMillimes: true } } },
      }),
      ctx.canInventory
        ? prisma.opsProduct.findMany({
            where: { active: true, ...(ctx.activities.length ? { activity: { in: ctx.activities as OpsActivity[] } } : {}) },
            orderBy: { name: "asc" },
            select: { id: true, name: true, sku: true },
          })
        : Promise.resolve([]),
    ])
    const countOf = (status: string) => counts.find((row) => row.status === status)?._count ?? 0
    const people = await prisma.user.findMany({
      where: { id: { in: [...new Set([...inventories.flatMap((row) => [row.createdBy, row.sellerUserId]), ...recent.map((row) => row.sellerUserId)].filter((id): id is string => Boolean(id)))] } },
      select: { id: true, name: true, email: true },
    })
    const nameOf = (id: string | null) => (id ? people.find((row) => row.id === id)?.name || people.find((row) => row.id === id)?.email || "—" : "—")

    // Suggestions de contrôle.
    const recent30 = recent.filter((row) => row.createdAt >= since30)
    const vansToCheck = locations.filter((row) => row.kind === "VAN" && !recent30.some((inv) => inv.locationId === row.id))
    const shortBySeller = new Map<string, number>()
    const shortByProduct = new Map<string, number>()
    for (const inv of recent) {
      const short = inv.lines.filter((line) => (lineGap(line) ?? 0) < 0)
      if (short.length && inv.sellerUserId) shortBySeller.set(inv.sellerUserId, (shortBySeller.get(inv.sellerUserId) ?? 0) + 1)
      for (const line of short) shortByProduct.set(line.productId, (shortByProduct.get(line.productId) ?? 0) + 1)
    }
    const sellersToCheck = [...shortBySeller.entries()].filter(([, times]) => times >= 2).sort((a, b) => b[1] - a[1])
    const productIds = [...shortByProduct.entries()].filter(([, times]) => times >= 2).sort((a, b) => b[1] - a[1]).slice(0, 6)
    const oftenMissing = productIds.length ? await prisma.opsProduct.findMany({ where: { id: { in: productIds.map(([id]) => id) } }, select: { id: true, name: true } }) : []
    const accuracy = recent30.length ? Math.round(recent30.reduce((sum, inv) => sum + inventorySummary(inv.lines).accuracy, 0) / recent30.length) : null

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="check"
          eyebrow="Stock"
          title="Inventaires"
          description="Contrôle surprise d’un dépôt, d’un magasin ou d’une voiture. On compte, la direction décide des ajustements, tout est tracé."
          actions={
            ctx.canInventory && locations.length ? (
              <OpsDrawer label="Nouvel inventaire" title="Lancer un inventaire" description="La liste et le stock de départ sont figés au lancement. Les ventes faites pendant le comptage sont déduites.">
                <OpsForm action={createInventoryAction} submit="Lancer le comptage" pendingLabel="Préparation…">
                  <Field label="Où ?">
                    <select name="locationId" required className={fieldClass} defaultValue={sp.emplacement ?? ""}>
                      <option value="" disabled>
                        Choisir un dépôt, un magasin ou une voiture
                      </option>
                      {["VAN", "DEPOT", "SHOP"].map((kind) => {
                        const rows = locations.filter((row) => row.kind === kind)
                        return rows.length ? (
                          <optgroup key={kind} label={`${KIND_LABEL[kind]}s`}>
                            {rows.map((row) => (
                              <option key={row.id} value={row.id}>
                                {row.name}
                                {row.plate ? ` · ${row.plate}` : ""}
                              </option>
                            ))}
                          </optgroup>
                        ) : null
                      })}
                    </select>
                  </Field>
                  <fieldset>
                    <legend className="text-[13px] font-medium text-slate-700">Quoi compter ?</legend>
                    <div className="mt-2 space-y-2">
                      {INVENTORY_SCOPES.map((scope, index) => (
                        <label key={scope.value} className="flex cursor-pointer items-start gap-3 rounded-xl p-3 text-sm ring-1 ring-inset ring-slate-200 has-[:checked]:bg-violet-50 has-[:checked]:ring-2 has-[:checked]:ring-violet-500">
                          <input type="radio" name="scope" value={scope.value} defaultChecked={index === 0} className="mt-0.5 h-4 w-4 accent-violet-600" />
                          <span>
                            <span className="block font-semibold text-slate-900">{scope.label}</span>
                            <span className="block text-xs leading-5 text-slate-500">{scope.hint}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <FieldGrid>
                    <Field label="Nombre d’articles" hint="Tirage, plus chers, plus vendus.">
                      <input name="count" type="number" min={1} max={200} defaultValue={10} className={fieldClass} />
                    </Field>
                    <Field label="Activité" hint="Pour « Une activité ».">
                      <select name="activity" className={fieldClass} defaultValue="">
                        <option value="">—</option>
                        {STOCK_ACTIVITIES.filter((row) => !ctx.activities.length || ctx.activities.includes(row.value)).map((row) => (
                          <option key={row.value} value={row.value}>
                            {row.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </FieldGrid>
                  <Field label="Articles choisis" hint="Pour « Articles choisis » : maintenez Ctrl (ou touchez sur téléphone) pour en cocher plusieurs.">
                    <select name="productId" multiple size={7} className={fieldClass}>
                      {products.map((row) => (
                        <option key={row.id} value={row.id}>
                          {row.name} · {row.sku}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-slate-50 p-3 text-sm">
                    <input type="checkbox" name="blind" value="1" defaultChecked className="mt-0.5 h-4 w-4 accent-violet-600" />
                    <span>
                      <b>À l’aveugle (recommandé)</b>
                      <span className="block text-xs text-slate-500">Le compteur ne voit pas la quantité attendue : il compte ce qu’il voit, l’écart s’affiche à la fin.</span>
                    </span>
                  </label>
                  <Field label="Note (facultatif)">
                    <input name="note" maxLength={500} placeholder="Ex. contrôle sur la route, secteur nord" className={fieldClass} />
                  </Field>
                </OpsForm>
              </OpsDrawer>
            ) : null
          }
        />

        <OpsStatStrip
          items={[
            { label: "À compter", value: String(countOf("COUNTING")), icon: "check", tone: "violet", href: `${base}?vue=en-cours` },
            { label: "Écarts à décider", value: String(countOf("COUNTED")), icon: "alert", tone: "amber", href: `${base}?vue=a-decider` },
            { label: "Contrôles (30 j)", value: String(recent30.length), icon: "chart", tone: "sky" },
            { label: "Justesse moyenne (30 j)", value: accuracy == null ? "—" : `${accuracy} %`, hint: "Articles trouvés exacts", icon: "gauge", tone: "emerald" },
          ]}
        />

        {vansToCheck.length || sellersToCheck.length || oftenMissing.length ? (
          <OpsPanel title="À contrôler" description="Suggestions d’après les derniers inventaires." icon="sparkles" tone="amber">
            <div className="grid gap-4 px-5 pb-5 md:grid-cols-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Voitures non contrôlées depuis 30 j</p>
                <ul className="mt-2 space-y-1 text-sm">
                  {vansToCheck.slice(0, 8).map((row) => (
                    <li key={row.id}>
                      <Link href={`${base}?emplacement=${row.id}`} className="text-slate-800 hover:text-violet-700 hover:underline">
                        {row.name}
                        {row.plate ? ` · ${row.plate}` : ""}
                      </Link>
                    </li>
                  ))}
                  {!vansToCheck.length ? <li className="text-slate-400">Toutes contrôlées</li> : null}
                </ul>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Vendeurs aux manquants répétés (90 j)</p>
                <ul className="mt-2 space-y-1 text-sm">
                  {sellersToCheck.map(([id, times]) => (
                    <li key={id} className="text-slate-800">
                      {nameOf(id)} <span className="text-rose-600">· {times} contrôles avec manquant</span>
                    </li>
                  ))}
                  {!sellersToCheck.length ? <li className="text-slate-400">Aucun</li> : null}
                </ul>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Articles souvent manquants (90 j)</p>
                <ul className="mt-2 space-y-1 text-sm">
                  {productIds.map(([id, times]) => (
                    <li key={id} className="text-slate-800">
                      {oftenMissing.find((row) => row.id === id)?.name ?? "—"} <span className="text-rose-600">· {times} fois</span>
                    </li>
                  ))}
                  {!productIds.length ? <li className="text-slate-400">Aucun</li> : null}
                </ul>
              </div>
            </div>
          </OpsPanel>
        ) : null}

        <OpsTabs tabs={VIEWS.map((row) => ({ href: `${base}?vue=${row.value}`, label: row.label, active: row.value === view.value, count: row.status.reduce((sum, status) => sum + countOf(status), 0) }))} />

        {inventories.length ? (
          <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-900/[0.06]">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">N°</th>
                  <th className="px-4 py-2.5">Emplacement</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">État</th>
                  <th className="px-4 py-2.5 text-right">Résultat</th>
                  <th className="px-4 py-2.5">Lancé par</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inventories.map((inv) => {
                  const summary = inventorySummary(inv.lines)
                  const status = INVENTORY_STATUS[inv.status] ?? INVENTORY_STATUS.COUNTING
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <Link href={`${base}?id=${inv.id}`} className="font-semibold text-violet-700 hover:underline">
                          {inv.number}
                        </Link>
                        <p className="text-xs text-slate-400">{when(inv.createdAt)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-slate-900">
                          {KIND_LABEL[inv.location.kind]} {inv.location.name}
                        </p>
                        {inv.sellerUserId ? <p className="text-xs text-slate-500">Vendeur : {nameOf(inv.sellerUserId)}</p> : null}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {inv.scopeLabel}
                        {inv.blind ? <span className="block text-xs text-slate-400">à l’aveugle</span> : null}
                      </td>
                      <td className="px-4 py-3">
                        <OpsBadge tone={status.tone}>{status.label}</OpsBadge>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {inv.status === "COUNTING" ? (
                          <span className="text-slate-500">
                            {summary.counted}/{summary.total} compté(s)
                          </span>
                        ) : inv.status === "CANCELLED" ? (
                          "—"
                        ) : (
                          <>
                            <span className={summary.accuracy === 100 ? "font-semibold text-emerald-600" : "font-semibold text-slate-900"}>{summary.accuracy} % juste</span>
                            {summary.shortUnits ? <span className="block text-xs text-rose-600">manque {formatTnd(summary.shortSell)}</span> : null}
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{nameOf(inv.createdBy)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <OpsEmptyState icon="check" title="Rien ici" text={view.value === "en-cours" ? "Aucun comptage en cours. Lancez un inventaire avec « Nouvel inventaire »." : "Aucun inventaire dans cette liste."} />
        )}
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}

async function Detail({ id, base, ctx, scopeWhere }: { id: string; base: string; ctx: Awaited<ReturnType<typeof getOpsContext>>; scopeWhere: object }) {
  const inv = await prisma.opsInventory.findFirst({
    where: { id, ...scopeWhere },
    include: { location: true, lines: { include: { product: { select: { name: true, sku: true, barcode: true, unitBarcode: true } } }, orderBy: { product: { name: "asc" } } } },
  })
  if (!inv) return <OpsEmptyState icon="alert" title="Inventaire introuvable" text="Il n’existe pas ou il n’est pas dans vos emplacements." href={base} cta="Retour aux inventaires" />
  const people = await prisma.user.findMany({
    where: { id: { in: [...new Set([inv.createdBy, inv.countedBy, inv.closedBy, inv.sellerUserId, ...inv.lines.flatMap((line) => [line.countedBy, line.decidedBy])].filter((value): value is string => Boolean(value)))] } },
    select: { id: true, name: true, email: true },
  })
  const nameOf = (userId: string | null) => (userId ? people.find((row) => row.id === userId)?.name || people.find((row) => row.id === userId)?.email || "—" : "—")
  const status = INVENTORY_STATUS[inv.status] ?? INVENTORY_STATUS.COUNTING
  const title = `${inv.number} · ${KIND_LABEL[inv.location.kind]} ${inv.location.name}`
  const header = (
    <OpsPageHeader
      icon="check"
      eyebrow="Inventaire"
      title={title}
      description={`${inv.scopeLabel ?? ""}${inv.blind ? " · à l’aveugle" : ""} · lancé le ${when(inv.createdAt)} par ${nameOf(inv.createdBy)}${inv.sellerUserId ? ` · vendeur : ${nameOf(inv.sellerUserId)}` : ""}`}
      actions={
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Link href={base} className="text-sm font-semibold text-violet-700 hover:underline">
            ← Tous les inventaires
          </Link>
          <OpsBadge tone={status.tone}>{status.label}</OpsBadge>
        </div>
      }
    />
  )

  if (inv.status === "COUNTING") {
    const cancel =
      inv.createdBy === ctx.userId || ctx.canInventoryAdjust ? (
        <OpsDrawer label="Annuler l’inventaire" variant="ghost" size="sm" icon="none" title="Annuler cet inventaire ?" description="Le stock n’a pas été touché. L’annulation reste au Journal sensible.">
          <OpsForm action={cancelInventoryAction} submit="Annuler l’inventaire" tone="danger">
            <input type="hidden" name="id" value={inv.id} />
            <Field label="Motif">
              <input name="reason" required maxLength={500} className={fieldClass} placeholder="Ex. mauvais emplacement choisi" />
            </Field>
          </OpsForm>
        </OpsDrawer>
      ) : null
    if (!ctx.canInventory) {
      return (
        <div className="space-y-6">
          {header}
          <OpsEmptyState icon="check" title="Comptage en cours" text="Le contrôleur n’a pas encore terminé. Les écarts s’afficheront ici à la fin du comptage." />
          {cancel}
        </div>
      )
    }
    // Non aveugle : le compteur voit le stock actuel (ventes du moment comprises).
    const stocks = inv.blind ? [] : await prisma.opsStock.findMany({ where: { locationId: inv.locationId, productId: { in: inv.lines.map((line) => line.productId) } } })
    const products = await prisma.opsProduct.findMany({
      where: { active: true, ...(ctx.activities.length ? { activity: { in: ctx.activities as OpsActivity[] } } : {}) },
      orderBy: { name: "asc" },
      select: { id: true, name: true, sku: true, barcode: true, unitBarcode: true, unitsPerCarton: true },
    })
    const codes = (row: { barcode: string | null; unitBarcode: string | null }) => [row.barcode, row.unitBarcode].filter((code): code is string => Boolean(code))
    return (
      <div className="space-y-6">
        {header}
        <CountDesk
          inventoryId={inv.id}
          number={inv.number}
          blind={inv.blind}
          lines={inv.lines.map((line) => ({
            productId: line.productId,
            name: line.product.name,
            sku: line.product.sku,
            codes: codes(line.product),
            per: line.unitsPerCarton,
            counted: line.countedQty,
            expected: inv.blind ? null : (stocks.find((row) => row.productId === line.productId)?.onHand ?? 0),
            note: line.note,
            by: line.countedBy ? nameOf(line.countedBy) : null,
            added: line.added,
          }))}
          products={products.map((row) => ({ id: row.id, name: row.name, sku: row.sku, codes: codes(row), per: row.unitsPerCarton }))}
        />
        <div className="print:hidden">{cancel}</div>
      </div>
    )
  }

  const summary = inventorySummary(inv.lines)
  const gaps = inv.lines.map((line) => ({ line, gap: lineGap(line) ?? 0 }))
  const fmt = (line: (typeof inv.lines)[number], pieces: number) => formatUnits(pieces, { unitsPerCarton: line.unitsPerCarton })
  const counters = [inv.countedBy, ...inv.lines.map((line) => line.countedBy)]
  const mayDecide = ctx.canInventoryAdjust && inv.status === "COUNTED"
  const ownCount = !canDecideOwn({ userId: ctx.userId, role: ctx.role, counters })
  const toDecide = gaps.filter((row) => row.gap !== 0)

  return (
    <div className="space-y-6">
      {header}
      {inv.status === "CANCELLED" ? (
        <p className="rounded-2xl bg-slate-100 px-4 py-3 text-sm text-slate-700">
          Annulé le {inv.closedAt ? when(inv.closedAt) : "—"} par {nameOf(inv.closedBy)} : {inv.cancelReason}
        </p>
      ) : null}
      <OpsStatStrip
        items={[
          { label: "Justesse", value: `${summary.accuracy} %`, hint: `${summary.exact}/${summary.counted} article(s) exact(s)`, icon: "gauge", tone: summary.accuracy === 100 ? "emerald" : "amber" },
          { label: "Manquants", value: formatTnd(summary.shortSell), hint: `${summary.shortUnits} pièce(s), au prix de vente`, icon: "alert", tone: "rose" },
          { label: "Surplus", value: formatTnd(summary.overSell), hint: `${summary.overUnits} pièce(s), au prix de vente`, icon: "trend", tone: "sky" },
          ctx.canSeeCosts
            ? { label: "Écart net au prix de revient", value: formatTnd(summary.overCost - summary.shortCost), hint: "Surplus − manquants", icon: "wallet", tone: "violet" }
            : { label: "Comptage", value: inv.countedAt ? when(inv.countedAt) : "—", hint: `par ${nameOf(inv.countedBy)}`, icon: "calendar", tone: "violet" },
        ]}
      />

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-900/[0.06] print:shadow-none print:ring-0">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-4 py-2.5">Article</th>
              <th className="px-4 py-2.5 text-right">Attendu</th>
              <th className="px-4 py-2.5 text-right">Compté</th>
              <th className="px-4 py-2.5 text-right">Écart</th>
              <th className="px-4 py-2.5 text-right">Valeur (vente)</th>
              <th className="px-4 py-2.5">Note · compté par</th>
              <th className="px-4 py-2.5">Décision</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {gaps.map(({ line, gap }) => (
              <tr key={line.id} className={gap < 0 ? "bg-rose-50/40" : gap > 0 ? "bg-amber-50/40" : ""}>
                <td className="px-4 py-2.5">
                  <p className="font-medium text-slate-900">
                    {line.product.name}
                    {line.added ? <span className="ml-1 text-xs font-semibold text-amber-700">(trouvé en plus)</span> : null}
                  </p>
                  <p className="text-xs text-slate-400">
                    {line.product.sku}
                    {line.expectedQty != null && line.expectedQty !== line.startQty ? ` · au lancement ${fmt(line, line.startQty)} (ventes pendant le comptage déduites)` : ""}
                  </p>
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">{line.expectedQty == null ? "—" : fmt(line, line.expectedQty)}</td>
                <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{line.countedQty == null ? "—" : fmt(line, line.countedQty)}</td>
                <td className={`px-4 py-2.5 text-right font-bold tabular-nums ${gap < 0 ? "text-rose-600" : gap > 0 ? "text-amber-700" : "text-emerald-600"}`}>
                  {gap === 0 ? "✓" : gap > 0 ? `+${fmt(line, gap)}` : `−${fmt(line, -gap)}`}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">{gap ? formatTnd(valueOf(gap, line.sellMillimes, { unitsPerCarton: line.unitsPerCarton })) : ""}</td>
                <td className="px-4 py-2.5 text-xs text-slate-500">
                  {line.note ? <span className="block text-slate-700">{line.note}</span> : null}
                  {nameOf(line.countedBy)}
                </td>
                <td className="px-4 py-2.5 text-xs">
                  {line.decision ? (
                    <span className={line.decision === "NONE" ? "text-slate-500" : "font-semibold text-slate-800"}>
                      {INVENTORY_DECISIONS[line.decision as keyof typeof INVENTORY_DECISIONS]?.label ?? line.decision}
                      <span className="block font-normal text-slate-400">{nameOf(line.decidedBy)}</span>
                    </span>
                  ) : gap ? (
                    <span className="text-amber-700">à décider</span>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {mayDecide && toDecide.length ? (
        ownCount ? (
          <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200 print:hidden">
            Vous avez compté cet inventaire : un autre responsable (direction ou comptable) doit valider les ajustements.
          </p>
        ) : (
          <OpsPanel title="Décider des écarts" description="Ajuster corrige le stock et l’écrit en comptabilité au prix de revient. « Constat seulement » ne touche pas au stock." icon="alert" tone="amber">
            <div className="px-5 pb-5 print:hidden">
              <OpsForm action={decideInventoryAction} submit="Valider les décisions" pendingLabel="Ajustement…">
                <input type="hidden" name="id" value={inv.id} />
                <ul className="divide-y divide-slate-100 rounded-2xl ring-1 ring-slate-200">
                  {toDecide.map(({ line, gap }) => {
                    const options = decisionsFor(gap, Boolean(inv.sellerUserId))
                    return (
                      <li key={line.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900">{line.product.name}</p>
                          <p className={`text-xs font-semibold ${gap < 0 ? "text-rose-600" : "text-amber-700"}`}>
                            {gap < 0 ? `Manque ${fmt(line, -gap)}` : `Surplus ${fmt(line, gap)}`}
                            {ctx.canSeeCosts ? ` · ${formatTnd(valueOf(Math.abs(gap), line.costMillimes, { unitsPerCarton: line.unitsPerCarton }))} au prix de revient` : ""}
                          </p>
                        </div>
                        <select name={`decision_${line.id}`} defaultValue={options[0]} className={`${fieldClass} mt-0 w-auto min-w-[16rem]`}>
                          {options.map((option) => (
                            <option key={option} value={option}>
                              {INVENTORY_DECISIONS[option].label}
                            </option>
                          ))}
                        </select>
                      </li>
                    )
                  })}
                </ul>
                <Field label="Note de décision (facultatif)">
                  <input name="note" maxLength={300} className={fieldClass} placeholder="Ex. vu avec le vendeur, retenue sur la paie de décembre" />
                </Field>
              </OpsForm>
            </div>
          </OpsPanel>
        )
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {inv.note ? <p className="text-sm text-slate-600">Note : {inv.note}</p> : <span />}
        <PrintButton />
      </div>
      <div className="hidden grid-cols-3 gap-6 pt-10 text-sm text-slate-700 print:grid">
        <div className="border-t border-slate-400 pt-2">Contrôleur : {nameOf(inv.countedBy)}</div>
        <div className="border-t border-slate-400 pt-2">{inv.sellerUserId ? `Vendeur : ${nameOf(inv.sellerUserId)}` : "Responsable de l’emplacement"}</div>
        <div className="border-t border-slate-400 pt-2">Direction{inv.closedBy ? ` : ${nameOf(inv.closedBy)}` : ""}</div>
      </div>
    </div>
  )
}
