import { IfPage } from "@/app/ops/_components/if-page"
import { guardPage } from "@/lib/ops/guard"
import { cookies, headers } from "next/headers"
import { Lock } from "lucide-react"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing, loadCatalog, loadStocks } from "@/lib/ops/queries"
import { tnDayRange } from "@/lib/ops/live"
import { prisma } from "@/lib/prisma"
import { OpsMissing } from "../_components/shell"
import { SaleDesk } from "../_components/sale-desk"
import { Field, OpsForm, fieldClass } from "../_components/form"
import { OpsDrawer } from "../_components/drawer"
import { OpsLinkButton, OpsPageHeader } from "../_components/ui"
import { pinAction } from "@/app/actions/ops"
import { saleAllowances } from "@/lib/ops/access"
import { currentVan, vanFirst, vanHolders } from "@/lib/ops/vans"
import { dayTourOf, offlineStamp, tourPhase } from "@/lib/ops/tour-day"
import { AutoPrepare } from "../_components/auto-prepare"
import { TourClock } from "../_components/tour-clock"
import { EndTourButton, ReopenTourButton, StartTourCard } from "../_components/tour-controls"

export default async function TerrainPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await guardPage("/terrain")
  const ctx = await getOpsContext()
  if (!ctx.canSell) return <p className="text-sm text-slate-600">Ce profil ne vend pas.</p>
  const sp = await searchParams
  try {
    const today = tnDayRange()
    const [catalog, stocks, pin, dayTour, dayVan] = await Promise.all([
      loadCatalog(ctx),
      loadStocks(ctx),
      prisma.opsPin.findUnique({ where: { userId: ctx.userId } }),
      dayTourOf(ctx.userId),
      currentVan(ctx),
    ])
    const phase = tourPhase(dayTour)
    const liveTour = phase === "IN_PROGRESS" ? dayTour : null
    // Vendeur ambulant (sans droit stock) : il vend depuis la voiture de sa tournée, rien d'autre.
    const vanLocked = !ctx.canStock && Boolean(liveTour)
    const saleLocations = vanLocked ? catalog.locations.filter((location) => location.id === liveTour!.locationId) : vanFirst(catalog.locations, dayVan.van?.id)
    const locationIds = new Set(saleLocations.map((location) => location.id))
    const jar = await cookies()
    const unlocked = jar.get("ops_unlock")?.value === ctx.userId
    const host = (await headers()).get("host")
    const printBase = opsHref("", isOpsPublicHost(host)).replace(/\/$/, "") || ""
    const href = (path: string) => opsHref(path, isOpsPublicHost(host))

    if (pin && !unlocked) {
      return (
        <div className="mx-auto mt-6 max-w-sm rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-900/[0.06]">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
            <Lock className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-xl font-bold text-slate-900">Code de tournée</h1>
          <p className="mt-1.5 text-sm leading-6 text-slate-500">Entrez vos 4 chiffres pour ouvrir la vente terrain.</p>
          <div className="mt-5 text-left">
            <OpsForm action={pinAction} submit="Ouvrir la vente">
              <input name="mode" type="hidden" value="unlock" />
              <input
                name="pin"
                inputMode="numeric"
                pattern="[0-9]{4}"
                maxLength={4}
                required
                autoFocus
                aria-label="Code PIN"
                className="block min-h-14 w-full rounded-2xl border-0 bg-slate-50 text-center text-2xl font-bold tracking-[0.6em] text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500"
              />
            </OpsForm>
          </div>
          {ctx.canShop ? (
            <IfPage path="/caisse">
            <p className="mt-4 text-xs text-slate-500">
              Vente au comptoir sans code :{" "}
              <a href={href("/caisse")} className="font-semibold text-violet-700 hover:underline">
                caisse magasin
              </a>
            </p>
            </IfPage>
          ) : null}
        </div>
      )
    }

    if (!liveTour && !ctx.canSellWithoutTour) {
      const [sortie, holders, sessions] = await Promise.all([
        prisma.opsSortie.findFirst({ where: { sellerUserId: ctx.userId, createdAt: { gte: today.from, lt: today.to } }, select: { id: true } }),
        vanHolders(dayVan.vans.map((row) => row.id), ctx.userId),
        prisma.opsTour.count({ where: { sellerUserId: ctx.userId, date: { gte: today.from, lt: today.to }, status: { not: "CANCELLED" }, startedAt: { not: null } } }),
      ])
      return (
        <div className="mx-auto max-w-2xl space-y-5">
          <OpsPageHeader
            icon="cart"
            eyebrow="Vente terrain"
            title="Vendre"
            description={phase === "DONE" ? "Votre tournée d’aujourd’hui est terminée." : "Pour vendre, démarrez d’abord votre tournée."}
            actions={<OpsLinkButton href={href("/jour")} variant="secondary">Ma journée</OpsLinkButton>}
          />
          {phase === "DONE" && dayTour?.startedAt ? (
            <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-900/[0.06]">
              <p className="text-lg font-bold text-slate-900">Tournée terminée</p>
              <p className="mt-2 text-slate-600">
                <TourClock startedAt={dayTour.startedAt.toISOString()} endedAt={(dayTour.endedAt ?? new Date()).toISOString()} tone="dark" size="sm" />
              </p>
              <p className="mt-2 text-sm text-slate-500">
                {dayTour.startKm != null && dayTour.endKm != null ? `${(dayTour.endKm - dayTour.startKm).toLocaleString("fr-FR")} km parcourus. ` : ""}La vente est fermée jusqu’à demain.
              </p>
              <div className="mt-4 flex justify-center">
                <ReopenTourButton tourId={dayTour.id} />
              </div>
            </div>
          ) : null}
          <StartTourCard
            vans={dayVan.vans}
            vanId={dayVan.van?.id ?? null}
            userId={ctx.userId}
            loaded={Boolean(sortie)}
            holders={holders}
            session={phase === "DONE" ? sessions + 1 : 1}
          />
        </div>
      )
    }

    const daySortie = await prisma.opsSortie.findFirst({ where: { sellerUserId: ctx.userId, createdAt: { gte: today.from, lt: today.to } }, orderBy: { createdAt: "desc" }, select: { id: true, receivedAt: true } })
    const tourStops = liveTour ? await prisma.opsTourStop.findMany({ where: { tourId: liveTour.id }, select: { status: true } }) : []
    const tourSales = liveTour ? await prisma.opsDocument.findMany({ where: { tourId: liveTour.id, status: { not: "CANCELLED" }, kind: { not: "AVOIR" } }, select: { htMillimes: true, kind: true, sourceDocumentId: true } }) : []
    const tourSold = tourSales.filter((doc) => !(doc.kind === "INVOICE" && doc.sourceDocumentId))
    const tourHt = tourSold.reduce((sum, doc) => sum + doc.htMillimes, 0)

    return (
      <div className="space-y-5">
        {liveTour?.startedAt ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-500 px-4 py-3 text-white shadow-sm">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-white/80">Tournée en cours · {saleLocations[0]?.name}</p>
              <TourClock startedAt={liveTour.startedAt.toISOString()} size="sm" />
              <div className="mt-1 [&_p]:!text-white/90">
                <AutoPrepare stamp={offlineStamp(liveTour, daySortie)} />
              </div>
            </div>
            <div className="text-slate-900">
              <EndTourButton
                tourId={liveTour.id}
                startKm={liveTour.startKm}
                visited={tourStops.filter((stop) => stop.status === "VISITED").length}
                planned={tourStops.length}
                sales={`${tourSold.length} · ${Math.round(tourHt / 1000).toLocaleString("fr-FR")} TND HT`}
                size="md"
              />
            </div>
          </div>
        ) : null}
        <OpsPageHeader
          icon="cart"
          eyebrow={liveTour ? "Tournée en cours" : "Vente terrain"}
          title="Vendre"
          description="Touchez les articles, choisissez le client et le paiement, validez. Fonctionne aussi sans réseau."
          actions={
            <>
              {!pin ? (
                <OpsDrawer label="Créer mon code PIN" title="Code PIN de tournée" description="4 chiffres pour rouvrir rapidement l’écran de vente." variant="secondary" icon="none">
                  <OpsForm action={pinAction} submit="Enregistrer le code">
                    <input name="mode" type="hidden" value="set" />
                    <Field label="Code à 4 chiffres">
                      <input name="pin" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required className={fieldClass} />
                    </Field>
                  </OpsForm>
                </OpsDrawer>
              ) : null}
              <IfPage path="/ventes/avoir"><OpsLinkButton href={href("/ventes/avoir")} variant="secondary">Retour / avoir</OpsLinkButton></IfPage>
              <IfPage path="/caisse"><OpsLinkButton href={href("/caisse")}>Caisse magasin</OpsLinkButton></IfPage>
            </>
          }
        />
        <SaleDesk
          products={catalog.products}
          customers={catalog.customers}
          locations={saleLocations}
          stocks={stocks
            .filter((row) => locationIds.has(row.locationId))
            .map((row) => ({
              productId: row.productId,
              locationId: row.locationId,
              onHand: row.onHand,
              reserved: row.reserved,
            }))}
          printBase={printBase || "/ops"}
          defaultChannel="TERRAIN"
          tourId={liveTour?.id || null}
          lockedLocationId={vanLocked ? liveTour!.locationId : null}
          initialCustomerId={sp.client && catalog.customers.some((customer) => customer.id === sp.client) ? sp.client : ""}
          {...saleAllowances(ctx)}
        />
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
