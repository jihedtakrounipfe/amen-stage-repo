import { guardPage } from "@/lib/ops/guard"
import Link from "next/link"
import { headers } from "next/headers"
import { Printer } from "lucide-react"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing } from "@/lib/ops/queries"
import { tnMonthKey, tnMonthRange } from "@/lib/ops/live"
import { prisma } from "@/lib/prisma"
import type { OpsActivity } from "@prisma/client"
import { OpsMissing } from "../_components/shell"
import { OpsBadge, OpsEmptyState, OpsPageHeader, OpsStatStrip, OpsTabs } from "../_components/ui"
import { LoadingDesk, type LoadProduct } from "./loading-desk"
import { CloseDesk, type CloseLine } from "./close-desk"
import { ReturnDesk } from "./return-desk"
import { valueOf } from "@/lib/ops/packaging"
import { currentVan } from "@/lib/ops/vans"

const VIEWS = ["charger", "arrete", "retour", "historique"] as const
type View = (typeof VIEWS)[number]

function dinars(millimes: number) {
  return `${Math.round(millimes / 1000).toLocaleString("fr-FR")} TND`
}

function when(date: Date) {
  return date.toLocaleString("fr-FR", { timeZone: "Africa/Tunis", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
}

export default async function SortiePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await guardPage("/sortie")
  const ctx = await getOpsContext()
  if (!ctx.canSell && !ctx.canStock) return <p className="text-sm text-slate-600">Réservé au magasin et aux vendeurs.</p>
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  const printBase = href("/sortie")
  const sp = await searchParams
  const manager = ctx.canStock || ctx.role === "ADMIN"
  // Valeur des écarts au prix de revient : seulement avec le droit « Prix d'achat & marges ».
  const showValue = ctx.canSeeCosts

  try {
    const [vans, depots] = await Promise.all([
      prisma.opsLocation.findMany({
        where: {
          kind: "VAN",
          active: true,
          ...(ctx.seeAllStock ? {} : { OR: [{ id: { in: ctx.locationIds } }, { sellerUserId: null }] }),
        },
        orderBy: { name: "asc" },
      }),
      prisma.opsLocation.findMany({
        where: { kind: "DEPOT", active: true, ...(ctx.seeAllStock ? {} : { id: { in: ctx.locationIds } }) },
        orderBy: { name: "asc" },
      }),
    ])
    if (!vans.length || !depots.length) {
      return (
        <div className="space-y-6">
          <OpsPageHeader icon="truck" eyebrow="Stock" title="Chargement voiture" description="Sortie du dépôt vers la voiture, retour et arrêté du soir." />
          <OpsEmptyState
            icon="truck"
            title={!vans.length ? "Aucune voiture" : "Aucun dépôt"}
            text={!vans.length ? "Aucune voiture ne vous est attribuée. La direction peut en lier une dans Utilisateurs → Voitures." : "Créez un dépôt dans Stock → Dépôts & voitures."}
          />
        </div>
      )
    }

    const { van: dayVan } = await currentVan(ctx)
    const van = vans.find((row) => row.id === sp.voiture) ?? vans.find((row) => row.id === dayVan?.id) ?? vans.find((row) => row.sellerUserId === ctx.userId) ?? vans[0]
    const defaultDepot = depots[0]
    const since7 = new Date(Date.now() - 7 * 86_400_000)
    const month = tnMonthRange(tnMonthKey())

    const [products, stocks, sold, lastSortie, open, history, monthGaps] = await Promise.all([
      prisma.opsProduct.findMany({
        where: { active: true, ...(ctx.activities.length ? { activity: { in: ctx.activities as OpsActivity[] } } : {}) },
        orderBy: { name: "asc" },
        select: { id: true, name: true, sku: true, barcode: true, sellMillimes: true, costMillimes: true, imageUrl: true, unitsPerCarton: true, unitPremiumBp: true, unitSale: true },
      }),
      prisma.opsStock.findMany({ where: { locationId: { in: [van.id, ...depots.map((depot) => depot.id)] } } }),
      prisma.opsStockMove.groupBy({ by: ["productId"], where: { locationId: van.id, reason: "SALE", createdAt: { gte: since7 } }, _sum: { qty: true } }),
      prisma.opsSortie.findFirst({ where: { vanId: van.id }, orderBy: { createdAt: "desc" }, include: { lines: true } }),
      prisma.opsSortie.findMany({ where: { vanId: van.id, status: "ISSUED" }, orderBy: { createdAt: "asc" }, include: { lines: { include: { product: true } } } }),
      prisma.opsSortie.findMany({ where: { vanId: van.id }, orderBy: { createdAt: "desc" }, take: 20, include: { lines: true, depot: true } }),
      prisma.opsSortie.aggregate({ where: { vanId: van.id, status: "CLOSED", closedAt: { gte: month.from, lt: month.to } }, _sum: { gapMillimes: true } }),
    ])
    const oldest = open[0]?.createdAt
    const moves = oldest
      ? await prisma.opsStockMove.findMany({ where: { locationId: van.id, createdAt: { gte: oldest } }, select: { productId: true, qty: true, reason: true, createdAt: true } })
      : []
    const creators = await prisma.user.findMany({
      where: { id: { in: [...new Set(history.map((row) => row.sellerUserId))] } },
      select: { id: true, name: true, email: true },
    })
    const creatorName = (id: string) => creators.find((row) => row.id === id)?.name || creators.find((row) => row.id === id)?.email || "—"

    const stockAt = (productId: string, locationId: string) => {
      const row = stocks.find((item) => item.productId === productId && item.locationId === locationId)
      return row ? row.onHand - row.reserved : 0
    }
    const soldBy = new Map(sold.map((row) => [row.productId, Math.abs(Math.min(0, row._sum.qty ?? 0))]))
    const lastBy = new Map((lastSortie?.lines ?? []).map((line) => [line.productId, line.qtyOut]))

    const loadProducts: LoadProduct[] = products
      .map((product) => ({
        id: product.id,
        name: product.name,
        sku: product.sku,
        barcode: product.barcode,
        sellMillimes: product.sellMillimes,
        depot: stockAt(product.id, defaultDepot.id),
        van: stockAt(product.id, van.id),
        sold7: soldBy.get(product.id) ?? 0,
        lastLoad: lastBy.get(product.id) ?? 0,
        imageUrl: product.imageUrl,
        unitsPerCarton: product.unitsPerCarton,
      }))
      // Les articles utiles d'abord : vendus récemment, puis dernier bon, puis en stock dépôt.
      .sort((a, b) => b.sold7 - a.sold7 || b.lastLoad - a.lastLoad || Number(b.depot > 0) - Number(a.depot > 0) || a.name.localeCompare(b.name, "fr"))

    const vanStock = products
      .map((product) => ({ productId: product.id, name: product.name, onHand: stockAt(product.id, van.id), sell: product.sellMillimes, unitsPerCarton: product.unitsPerCarton }))
      .filter((row) => row.onHand > 0)
    const vanUnits = vanStock.reduce((sum, row) => sum + row.onHand, 0)
    const vanValue = vanStock.reduce((sum, row) => sum + valueOf(row.onHand, row.sell, row), 0)
    const gapMonth = monthGaps._sum.gapMillimes ?? 0

    const view: View = (VIEWS as readonly string[]).includes(sp.vue || "") ? (sp.vue as View) : open.length && new Date().getUTCHours() >= 14 ? "arrete" : "charger"
    const viewHref = (value: View) => `${printBase}?${new URLSearchParams({ ...(sp.voiture ? { voiture: van.id } : {}), vue: value })}`
    const vanLabel = `${van.name}${van.plate ? ` · ${van.plate}` : ""}`

    const closeLines = (sortie: (typeof open)[number]): CloseLine[] =>
      sortie.lines.map((line) => {
        const lineMoves = moves.filter((move) => move.productId === line.productId && move.createdAt >= sortie.createdAt)
        const sum = (reason: string) => lineMoves.filter((move) => move.reason === reason).reduce((total, move) => total + move.qty, 0)
        const soldQty = Math.abs(Math.min(0, sum("SALE")))
        const free = Math.abs(Math.min(0, sum("FREE_ISSUE")))
        const back = Math.abs(Math.min(0, sum("TRANSFER_OUT")))
        const loaded = line.openingQty + line.qtyOut
        return {
          productId: line.productId,
          name: line.product.name,
          loaded,
          sold: soldQty,
          free,
          back,
          expected: loaded - soldQty - free - back,
          // Quantités en pièces, prix de revient par carton.
          unitValue: showValue ? Math.round(line.product.costMillimes / Math.max(1, line.product.unitsPerCarton)) : 0,
          per: line.product.unitsPerCarton,
        }
      })

    // Relève : bon ouvert au nom d'un autre vendeur, ou stock dans la voiture sans bon ouvert.
    const foreign = open.find((sortie) => sortie.sellerUserId !== ctx.userId)
    const owner = foreign ? await prisma.user.findUnique({ where: { id: foreign.sellerUserId }, select: { name: true, email: true } }) : null
    const ownerName = owner ? owner.name || owner.email : null
    // Un responsable qui consulte toutes les voitures ne voit la relève que sur sa voiture du jour.
    const canTakeOver = ctx.canSell && (!manager || van.id === dayVan?.id) && (Boolean(foreign) || (!open.length && vanStock.length > 0))

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="truck"
          eyebrow="Stock"
          title="Chargement voiture"
          description="Le matin, chargez la voiture depuis le dépôt et imprimez le bon. Le soir, rendez les invendus puis faites l’arrêté."
        />

        {vans.length > 1 ? (
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {vans.map((row) => (
              <Link
                key={row.id}
                href={`${printBase}?${new URLSearchParams({ voiture: row.id, vue: view })}`}
                className={`inline-flex min-h-10 shrink-0 items-center rounded-full px-4 text-sm font-semibold transition ${
                  row.id === van.id ? "bg-slate-900 text-white" : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:ring-violet-300"
                }`}
              >
                {row.name}
                {row.plate ? <span className="ml-1.5 font-normal opacity-70">{row.plate}</span> : null}
              </Link>
            ))}
          </div>
        ) : null}

        <OpsStatStrip
          items={[
            { label: "Dans la voiture", value: `${vanUnits} u.`, hint: `${vanStock.length} article(s) · ${dinars(vanValue)} (prix de vente)`, icon: "truck", tone: "violet" },
            {
              label: "Bon ouvert",
              value: open.length ? open[open.length - 1].number : "Aucun",
              hint: open.length ? `chargé le ${when(open[open.length - 1].createdAt)} · arrêté à faire` : "Rien à arrêter",
              icon: "receipt",
              tone: open.length ? "amber" : "emerald",
              href: open.length ? viewHref("arrete") : undefined,
            },
            {
              label: "Dernier chargement",
              value: lastSortie ? when(lastSortie.createdAt) : "—",
              hint: lastSortie ? `${lastSortie.lines.reduce((sum, line) => sum + line.qtyOut, 0)} unités` : "Aucun bon",
              icon: "calendar",
              tone: "sky",
            },
            ...(showValue
              ? [{ label: "Écarts du mois", value: dinars(gapMonth), hint: "Manquants à l’arrêté (prix de revient)", icon: "alert" as const, tone: gapMonth > 0 ? ("rose" as const) : ("slate" as const) }]
              : []),
          ]}
        />

        <OpsTabs
          tabs={[
            { href: viewHref("charger"), label: "Charger", active: view === "charger" },
            { href: viewHref("arrete"), label: "Arrêté du soir", active: view === "arrete", count: open.length || undefined },
            { href: viewHref("retour"), label: "Retour au dépôt", active: view === "retour", count: vanStock.length || undefined },
            { href: viewHref("historique"), label: "Historique", active: view === "historique" },
          ]}
        />

        {view === "charger" ? (
          <LoadingDesk
            products={loadProducts}
            vanId={van.id}
            vanLabel={vanLabel}
            depots={depots.map((depot) => ({ id: depot.id, name: depot.name }))}
            defaultDepotId={defaultDepot.id}
            printBase={printBase}
          />
        ) : null}

        {canTakeOver ? (
          <CloseDesk
            sortieId={foreign?.id ?? ""}
            number={foreign?.number ?? ""}
            openedAt={foreign ? when(foreign.createdAt) : ""}
            lines={foreign ? closeLines(foreign) : []}
            showValue={showValue}
            takeover={{ vanId: van.id, owner: ownerName }}
          />
        ) : null}

        {view === "arrete" ? (
          open.length ? (
            <div className="space-y-4">
              {open.filter((sortie) => !(canTakeOver && sortie.id === foreign?.id)).map((sortie) => (
                <CloseDesk key={sortie.id} sortieId={sortie.id} number={sortie.number} openedAt={when(sortie.createdAt)} lines={closeLines(sortie)} showValue={showValue} />
              ))}
            </div>
          ) : (
            <OpsEmptyState icon="check" title="Rien à arrêter" text="Tous les bons de cette voiture sont arrêtés." />
          )
        ) : null}

        {view === "retour" ? (
          <ReturnDesk
            vanId={van.id}
            depots={depots.map((depot) => ({ id: depot.id, name: depot.name }))}
            defaultDepotId={defaultDepot.id}
            stock={vanStock.map(({ productId, name, onHand, unitsPerCarton }) => ({ productId, name, onHand, per: unitsPerCarton }))}
          />
        ) : null}

        {view === "historique" ? (
          history.length ? (
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-900/[0.06]">
              {history.map((sortie) => {
                const units = sortie.lines.reduce((sum, line) => sum + line.qtyOut, 0)
                const missing = sortie.lines.reduce((sum, line) => sum + Math.max(0, line.qtyMissing), 0)
                return (
                  <li key={sortie.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-900">
                        {sortie.number}
                        <span className="ml-2 align-middle">
                          {sortie.status === "CLOSED" ? (
                            missing ? (
                              <OpsBadge tone="danger">Arrêté · manque {missing}</OpsBadge>
                            ) : (
                              <OpsBadge tone="good">Arrêté · juste</OpsBadge>
                            )
                          ) : (
                            <OpsBadge tone="warn">Ouvert</OpsBadge>
                          )}
                          {sortie.receivedAt ? (
                            <span className="ml-1.5">
                              <OpsBadge tone={sortie.receiveNote ? "danger" : "good"}>{sortie.receiveNote ? "Reçu avec écart" : "Reçu par le vendeur"}</OpsBadge>
                            </span>
                          ) : (
                            <span className="ml-1.5">
                              <OpsBadge tone="neutral">Réception non confirmée</OpsBadge>
                            </span>
                          )}
                        </span>
                      </p>
                      <p className="text-sm text-slate-500">
                        {when(sortie.createdAt)} · {sortie.lines.length} article(s), {units} unités · depuis {sortie.depot.name} · par {creatorName(sortie.sellerUserId)}
                        {showValue && sortie.gapMillimes > 0 ? ` · écart ${dinars(sortie.gapMillimes)}` : ""}
                      </p>
                      {sortie.note ? <p className="text-xs text-slate-400">{sortie.note}</p> : null}
                      {sortie.receiveNote ? <p className="text-xs font-medium text-rose-700">Écart signalé par le vendeur : {sortie.receiveNote}</p> : null}
                    </div>
                    <Link
                      href={`${printBase}/${sortie.id}/print`}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white px-3.5 text-sm font-semibold text-slate-700 ring-1 ring-inset ring-slate-200 hover:ring-violet-300"
                    >
                      <Printer className="h-4 w-4" /> Imprimer
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : (
            <OpsEmptyState icon="truck" title="Aucun bon" text="Le premier chargement apparaîtra ici." />
          )
        ) : null}
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
