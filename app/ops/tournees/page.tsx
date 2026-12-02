import { prisma } from "@/lib/prisma"
import { IfPage } from "@/app/ops/_components/if-page"
import { guardPage } from "@/lib/ops/guard"
import { SearchSelect } from "@/app/ops/_components/search-select"
import { headers } from "next/headers"
import { MapPin, Navigation, Phone } from "lucide-react"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing, loadTourDesk } from "@/lib/ops/queries"
import { coverageSummary, visitStatus } from "@/lib/ops/coverage"
import { tourStatus, visitOutcome } from "@/lib/ops/labels"
import { CHECKIN_RADIUS_M, distanceMeters, formatBp, formatDistance, tnTimeLabel } from "@/lib/ops/live"
import { OpsMissing } from "../_components/shell"
import { Field, FieldGrid, OpsForm, fieldClass } from "../_components/form"
import { OpsDrawer } from "../_components/drawer"
import { OpsDataTable } from "../_components/data-table"
import { OpsAvatar, OpsBadge, OpsCard, OpsPageHeader, OpsPanel, OpsProgressBar, OpsStatStrip } from "../_components/ui"
import { TourMapView } from "../_components/tour-map-view"
import { CheckInButtons } from "../_components/check-in-buttons"
import { OpenPointForm } from "../_components/open-point-form"
import { currentVan } from "@/lib/ops/vans"
import { dayTourOf, tourPhase } from "@/lib/ops/tour-day"
import { EndTourButton, StartTourCard } from "../_components/tour-controls"
import {
  addStopToTourAction,
  completeTourAction,
  correctTourKmAction,
  tourAction,
  updateVisitFrequencyAction,
  saveSellerProfileAction,
} from "@/app/actions/ops"

type Stop = {
  id: string
  label: string
  lat: number
  lng: number
  status: string
  outcome: string | null
  visitedAt: Date | null
  checkInLat: number | null
  checkInLng: number | null
  customer: { phone: string | null; lat: number | null; lng: number | null } | null
}

/** Écart entre la position du pointage et l'adresse du client. */
function gpsCheck(stop: Stop) {
  if (stop.status !== "VISITED") return null
  if (stop.checkInLat == null || stop.checkInLng == null) return { kind: "none" as const, meters: null }
  const target = stop.customer?.lat != null && stop.customer?.lng != null ? { lat: stop.customer.lat, lng: stop.customer.lng } : { lat: stop.lat, lng: stop.lng }
  const meters = distanceMeters({ lat: stop.checkInLat, lng: stop.checkInLng }, target)
  return { kind: meters <= CHECKIN_RADIUS_M ? ("ok" as const) : ("far" as const), meters }
}

function GpsBadge({ stop }: { stop: Stop }) {
  const check = gpsCheck(stop)
  if (!check) return null
  if (check.kind === "none") return <OpsBadge tone="warn">Sans GPS</OpsBadge>
  if (check.kind === "ok") return <OpsBadge tone="good">Sur place</OpsBadge>
  return <OpsBadge tone="danger">À {formatDistance(check.meters!)} du client</OpsBadge>
}

export default async function ToursPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await guardPage("/tournees")
  const ctx = await getOpsContext()
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  const sp = await searchParams
  try {
    const desk = await loadTourDesk(ctx, {
      dateFrom: sp.from,
      dateTo: sp.to,
      sellerUserId: sp.seller,
      sellerKind: sp.kind,
      status: sp.status,
    })
    const now = new Date()
    const coverage = coverageSummary(desk.customers, now)
    const dueCustomers = desk.customers
      .map((customer) => ({ customer, status: visitStatus(customer, now) }))
      .filter((row) => row.status.due || !row.customer.lastVisitAt)
      .sort((a, b) => b.status.overdueDays - a.status.overdueDays)
      .slice(0, 40)
    const sellerName = new Map(desk.sellers.map((seller) => [seller.id, seller.label]))

    // Carte : arrêts, positions réelles au pointage, traits d'écart.
    const allStops = desk.tours.flatMap((tour) => tour.stops.map((stop) => ({ ...stop, tourName: tour.name, sellerUserId: tour.sellerUserId })))
    const mapStops = [
      ...allStops
        .filter((stop) => Number.isFinite(stop.lat) && Number.isFinite(stop.lng))
        .map((stop) => ({
          id: stop.id,
          label: stop.label,
          lat: stop.lat,
          lng: stop.lng,
          note: `${stop.tourName} · ${stop.status === "VISITED" ? visitOutcome(stop.outcome) || "Visité" : "À visiter"}`,
          kind: stop.status === "VISITED" ? ("visited" as const) : ("tour" as const),
        })),
      ...allStops
        .filter((stop) => stop.checkInLat != null && stop.checkInLng != null)
        .map((stop) => {
          const check = gpsCheck(stop)
          return {
            id: `ci-${stop.id}`,
            label: `Pointage · ${stop.label}`,
            lat: stop.checkInLat as number,
            lng: stop.checkInLng as number,
            note: `${sellerName.get(stop.sellerUserId) || "Vendeur"} · ${stop.visitedAt ? tnTimeLabel(stop.visitedAt) : ""}${check?.meters != null ? ` · ${formatDistance(check.meters)} du client` : ""}`,
            kind: check?.kind === "far" ? ("far" as const) : ("checkin" as const),
          }
        }),
      ...(allStops.length
        ? []
        : dueCustomers
            .filter((row) => row.customer.lat != null && row.customer.lng != null)
            .map((row) => ({
              id: `due-${row.customer.id}`,
              label: row.customer.name,
              lat: row.customer.lat as number,
              lng: row.customer.lng as number,
              note: `${row.customer.city || "Client"} · ${row.status.label}`,
              kind: "due" as const,
            }))),
    ]
    const links = allStops
      .filter((stop) => stop.checkInLat != null && stop.checkInLng != null && stop.status === "VISITED")
      .map((stop) => {
        const check = gpsCheck(stop)!
        return { id: `l-${stop.id}`, from: [stop.checkInLat!, stop.checkInLng!] as [number, number], to: [stop.lat, stop.lng] as [number, number], far: check.kind === "far" }
      })
      .filter((link) => link.far)
    const path = allStops
      .filter((stop) => stop.visitedAt && stop.checkInLat != null && stop.checkInLng != null)
      .sort((a, b) => a.visitedAt!.getTime() - b.visitedAt!.getTime())
      .map((stop) => [stop.checkInLat!, stop.checkInLng!] as [number, number])

    // Contrôle GPS par vendeur.
    const visitedStops = allStops.filter((stop) => stop.status === "VISITED")
    const gpsBySeller = new Map<string, { visits: number; ok: number; far: number; none: number }>()
    for (const stop of visitedStops) {
      const row = gpsBySeller.get(stop.sellerUserId) ?? { visits: 0, ok: 0, far: 0, none: 0 }
      const check = gpsCheck(stop)
      row.visits += 1
      if (check?.kind === "ok") row.ok += 1
      else if (check?.kind === "far") row.far += 1
      else row.none += 1
      gpsBySeller.set(stop.sellerUserId, row)
    }
    const farTotal = [...gpsBySeller.values()].reduce((sum, row) => sum + row.far + row.none, 0)
    // Ventes terrain : position du téléphone comparée à celle du client.
    const tourSales = await prisma.opsDocument.findMany({
      where: { tourId: { in: desk.tours.map((tour) => tour.id) }, status: { not: "CANCELLED" }, kind: { not: "AVOIR" }, customerId: { not: null } },
      select: { sellerUserId: true, geoLat: true, geoDistanceM: true },
    })
    const salesGps = new Map<string, { sales: number; far: number; none: number }>()
    for (const doc of tourSales) {
      const row = salesGps.get(doc.sellerUserId) ?? { sales: 0, far: 0, none: 0 }
      row.sales += 1
      if (doc.geoLat == null) row.none += 1
      else if (doc.geoDistanceM != null && doc.geoDistanceM > CHECKIN_RADIUS_M) row.far += 1
      salesGps.set(doc.sellerUserId, row)
    }

    const [myDay, myTour] = ctx.canSell ? await Promise.all([currentVan(ctx), dayTourOf(ctx.userId)]) : [null, null]
    const myPhase = tourPhase(myTour)
    const myTourRow = myTour ? desk.tours.find((tour) => tour.id === myTour.id) : undefined
    const canManage = (sellerUserId: string) => sellerUserId === ctx.userId || ctx.role === "ADMIN"

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="pin"
          eyebrow="Force de vente"
          title="Tournées"
          description="Le parcours de chaque journée, les passages pointés avec leur position GPS, et les clients à ne pas oublier."
          actions={
            <>
              {ctx.canSell ? (
                <OpsDrawer label="Nouvelle tournée" variant="secondary" title="Planifier une tournée">
                  <OpsForm action={tourAction} submit="Créer la tournée">
                    <Field label="Nom">
                      <input name="name" className={fieldClass} placeholder="Tournée Gafsa nord" />
                    </Field>
                    <FieldGrid>
                      <Field label="Date">
                        <input name="date" type="date" required className={fieldClass} />
                      </Field>
                      <Field label="Voiture">
                        <select name="locationId" className={fieldClass} required>
                          {desk.locations.map((location) => (
                            <option key={location.id} value={location.id}>
                              {location.name}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </FieldGrid>
                    <Field label="Premier client">
                      <SearchSelect name="customerId" options={desk.customers.map((customer) => ({ value: customer.id, label: `${customer.name}` }))} emptyLabel="Sans client" />
                    </Field>
                  </OpsForm>
                  {desk.tours.length ? (
                    <div className="mt-8 border-t border-slate-100 pt-6">
                      <h3 className="text-sm font-semibold text-slate-900">Ajouter un client à une tournée</h3>
                      <div className="mt-3">
                        <OpsForm action={addStopToTourAction} submit="Ajouter l’arrêt">
                          <Field label="Tournée">
                            <select name="tourId" className={fieldClass} required>
                              {desk.tours.map((tour) => (
                                <option key={tour.id} value={tour.id}>
                                  {tour.name} · {tour.date.toLocaleDateString("fr-FR")}
                                </option>
                              ))}
                            </select>
                          </Field>
                          <Field label="Client">
                            <SearchSelect name="customerId" options={desk.customers.map((customer) => ({ value: customer.id, label: `${customer.name} (${customer.city || "—"})` }))} required />
                          </Field>
                        </OpsForm>
                      </div>
                    </div>
                  ) : null}
                </OpsDrawer>
              ) : null}
              {ctx.canSell ? (
                <OpsDrawer label="Ouvrir un point" variant="secondary" title="Ouvrir un nouveau point de vente" description="La position GPS du téléphone est prise automatiquement.">
                  <OpenPointForm
                    tours={desk.tours.filter((tour) => canManage(tour.sellerUserId)).slice(0, 8).map((tour) => ({ id: tour.id, name: tour.name }))}
                  />
                </OpsDrawer>
              ) : null}
              {ctx.canSell && myDay && myPhase !== "IN_PROGRESS" ? (
                <OpsDrawer label={myPhase === "DONE" ? "Nouvelle tournée (séance)" : "Démarrer ma tournée"} title="Démarrer ma tournée" description="Le stock de la voiture est photographié : imprimez ensuite le bon de départ à garder à bord.">
                  <StartTourCard vans={myDay.vans} vanId={myDay.van?.id ?? null} userId={ctx.userId} loaded session={myPhase === "DONE" ? 2 : 1} />
                </OpsDrawer>
              ) : null}
              {ctx.canSell && myTour && myPhase === "IN_PROGRESS" ? (
                <EndTourButton
                  tourId={myTour.id}
                  startKm={myTour.startKm}
                  visited={myTourRow?.stops.filter((stop) => stop.status === "VISITED").length ?? 0}
                  planned={myTourRow?.stops.length ?? 0}
                  sales={`${myTourRow?.documents.length ?? 0} vente(s)`}
                />
              ) : null}
            </>
          }
        />

        {/* Filtres toujours visibles : choisis en un geste, sans fenêtre à ouvrir. */}
        <form method="get" className="grid grid-cols-2 items-end gap-2 rounded-2xl bg-white p-3 ring-1 ring-slate-900/[0.06] sm:grid-cols-3 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto]">
          <label className="block text-xs font-medium text-slate-500">
            Du
            <input type="date" name="from" defaultValue={desk.filters.dateFrom} className={fieldClass} />
          </label>
          <label className="block text-xs font-medium text-slate-500">
            Au
            <input type="date" name="to" defaultValue={desk.filters.dateTo} className={fieldClass} />
          </label>
          {desk.isLead ? (
          <>
          <label className="block text-xs font-medium text-slate-500">
            Vendeur
            <select name="seller" defaultValue={desk.filters.sellerUserId} className={fieldClass}>
              <option value="">Tous</option>
              {desk.sellers.map((seller) => (
                <option key={seller.id} value={seller.id}>
                  {seller.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-medium text-slate-500">
            Type de vendeur
            <select name="kind" defaultValue={desk.filters.sellerKind} className={fieldClass}>
              <option value="">Tous</option>
              <option value="AMBULANT">Ambulant</option>
              <option value="SHOWROOM">Showroom</option>
              <option value="SUPERVISEUR">Superviseur</option>
            </select>
          </label>
          </>
          ) : null}
          <label className="block text-xs font-medium text-slate-500">
            Statut
            <select name="status" defaultValue={desk.filters.status} className={fieldClass}>
              <option value="">Tous</option>
              <option value="PLANNED">Planifiée</option>
              <option value="IN_PROGRESS">En cours</option>
              <option value="DONE">Terminée</option>
            </select>
          </label>
          <div className="flex gap-2">
            <button type="submit" className="flex min-h-11 flex-1 items-center justify-center rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white hover:bg-violet-700">
              Filtrer
            </button>
            <a href="?" className="flex min-h-11 items-center justify-center rounded-xl px-3 text-sm font-semibold text-slate-500 ring-1 ring-inset ring-slate-200 hover:bg-slate-50">
              Tout
            </a>
          </div>
        </form>

        <OpsStatStrip
          items={[
            { label: "Passages aujourd’hui", value: `${desk.kpis.visitedToday}/${desk.kpis.plannedToday || 0}`, hint: "Pointés / prévus", icon: "pin", tone: "violet" },
            { label: "Clients visités à temps", value: formatBp(coverage.coverageBp), hint: `${coverage.overdue} en retard · ${coverage.never} jamais`, icon: "users", tone: "emerald" },
            { label: "Visites utiles", value: formatBp(desk.kpis.hitRateBp), hint: `${desk.kpis.visitsInRange} visite(s) · vente, commande ou encaissement`, icon: "trend", tone: "sky" },
            { label: "Pointages à vérifier", value: String(farTotal), hint: `Loin du client (> ${CHECKIN_RADIUS_M} m) ou sans GPS`, icon: "alert", tone: farTotal ? "rose" : "emerald" },
          ]}
        />

        <OpsCard className="overflow-hidden">
          <TourMapView stops={mapStops} links={links} path={path} />
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-violet-600" /> À visiter</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Visité</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Position au pointage</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-600" /> Pointage loin du client</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-violet-400" /> Trajet réel</span>
          </div>
        </OpsCard>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          {/* Tournées */}
          <div className="space-y-4">
            {desk.tours.length === 0 ? (
              <OpsCard className="px-5 py-12 text-center text-sm text-slate-500">Aucune tournée sur la période. Démarrez ou planifiez une tournée.</OpsCard>
            ) : null}
            {desk.tours.map((tour) => {
              const visited = tour.stops.filter((stop) => stop.status === "VISITED").length
              const progress = tour.stops.length ? Math.round((visited * 10_000) / tour.stops.length) : 0
              return (
                <OpsCard key={tour.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
                    <div className="flex min-w-0 items-center gap-3">
                      <OpsAvatar name={sellerName.get(tour.sellerUserId) || "V"} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{tour.name}</p>
                        <p className="text-xs text-slate-500">
                          {tour.date.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })} · {sellerName.get(tour.sellerUserId) || "Vendeur"} · {tour.location.name}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <OpsBadge tone={tour.status === "IN_PROGRESS" ? "info" : tour.status === "DONE" ? "good" : "neutral"}>{tourStatus(tour.status)}</OpsBadge>
                      {tour.startStock ? (
                        <a href={`${href("/tournees")}/${tour.id}/depart`} className="inline-flex min-h-9 items-center rounded-lg px-3 text-sm font-semibold text-violet-700 ring-1 ring-inset ring-violet-200 hover:bg-violet-50">
                          Bon de départ
                        </a>
                      ) : null}
                      {tour.startKm != null && tour.endKm != null ? (
                        <span className="text-xs tabular-nums text-slate-500">{(tour.endKm - tour.startKm).toLocaleString("fr-FR")} km</span>
                      ) : null}
                      {(ctx.role === "ADMIN" || ctx.canObjectives || ctx.canFinance) && tour.startKm != null ? (
                        <OpsDrawer label="Corriger km" variant="ghost" size="sm" icon="edit" title={`Corriger les compteurs · ${tour.name}`} description="La correction et son motif sont gardés dans le Journal sensible.">
                          <OpsForm action={correctTourKmAction} submit="Corriger">
                            <input type="hidden" name="tourId" value={tour.id} />
                            <FieldGrid>
                              <Field label="Compteur au départ (km)">
                                <input name="startKm" required inputMode="numeric" defaultValue={tour.startKm ?? ""} className={fieldClass} />
                              </Field>
                              <Field label="Compteur au retour (km)" hint="Vide si la tournée est en cours">
                                <input name="endKm" inputMode="numeric" defaultValue={tour.endKm ?? ""} className={fieldClass} />
                              </Field>
                            </FieldGrid>
                            <Field label="Motif">
                              <input name="reason" required className={fieldClass} placeholder="Faute de frappe du vendeur : 125 430 et non 152 430" />
                            </Field>
                          </OpsForm>
                        </OpsDrawer>
                      ) : null}
                      {tour.status !== "DONE" && canManage(tour.sellerUserId) ? (
                        <OpsDrawer label="Clôturer" variant="secondary" size="sm" icon="none" title={`Clôturer ${tour.name} ?`} description={`${visited} passage(s) sur ${tour.stops.length}.`}>
                          <OpsForm action={completeTourAction} submit="Clôturer la tournée" tone="neutral">
                            <input type="hidden" name="tourId" value={tour.id} />
                            <Field label="Compteur au retour (km)" hint={tour.startKm != null ? `Départ : ${tour.startKm.toLocaleString("fr-FR")} km` : "Relevez le compteur de la voiture"}>
                              <input name="endKm" required inputMode="numeric" className={fieldClass} />
                            </Field>
                          </OpsForm>
                        </OpsDrawer>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-3 px-5">
                    <div className="flex-1">
                      <OpsProgressBar valueBp={progress} tone={progress >= 10_000 ? "good" : "accent"} />
                    </div>
                    <p className="text-xs font-semibold tabular-nums text-slate-600">
                      {visited}/{tour.stops.length} · {tour.documents.length} vente(s)
                    </p>
                  </div>
                  <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                    {tour.stops.length === 0 ? <li className="px-5 py-4 text-sm text-slate-500">Aucun arrêt. Ajoutez des clients à cette tournée.</li> : null}
                    {tour.stops.map((stop, index) => (
                      <li key={stop.id} className="px-5 py-3.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex min-w-0 items-start gap-3">
                            <span
                              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                stop.status === "VISITED" ? "bg-emerald-100 text-emerald-700" : stop.status === "SKIPPED" ? "bg-slate-100 text-slate-400" : "bg-violet-100 text-violet-700"
                              }`}
                            >
                              {index + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900">{stop.label}</p>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                {stop.visitedAt ? <span className="tabular-nums">{tnTimeLabel(stop.visitedAt)}</span> : null}
                                {stop.outcome ? <OpsBadge tone={["SALE", "ORDER", "COLLECTION"].includes(stop.outcome) ? "good" : "neutral"}>{visitOutcome(stop.outcome)}</OpsBadge> : null}
                                <GpsBadge stop={stop} />
                              </div>
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            {stop.customer?.phone ? (
                              <a href={`tel:${stop.customer.phone}`} className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 ring-1 ring-inset ring-slate-200 hover:bg-slate-50" aria-label="Appeler">
                                <Phone className="h-4 w-4" />
                              </a>
                            ) : null}
                            <a
                              href={`https://www.google.com/maps/dir/?api=1&destination=${stop.lat},${stop.lng}`}
                              target="_blank"
                              rel="noreferrer"
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"
                              aria-label="Itinéraire"
                            >
                              <Navigation className="h-4 w-4" />
                            </a>
                          </div>
                        </div>
                        {stop.status === "PLANNED" && canManage(tour.sellerUserId) ? (
                          <div className="mt-3 pl-10">
                            <CheckInButtons stopId={stop.id} />
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </OpsCard>
              )
            })}
          </div>

          {/* Clients dus */}
          <OpsPanel title="Clients à visiter" description="Rythme de passage dépassé ou jamais visités." icon="calendar" tone="amber" flush>
            <ul className="max-h-[720px] divide-y divide-slate-100 overflow-y-auto border-t border-slate-100">
              {dueCustomers.length === 0 ? <li className="px-5 py-6 text-sm text-slate-500">Tous les clients sont visités à temps.</li> : null}
              {dueCustomers.map(({ customer, status }) => (
                <li key={customer.id} className="px-5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{customer.name}</p>
                      <p className="flex items-center gap-1 text-xs text-slate-500">
                        <MapPin className="h-3 w-3" /> {customer.city || "—"} · tous les {customer.visitEveryDays} j
                      </p>
                    </div>
                    <OpsBadge tone={status.tone}>{status.label}</OpsBadge>
                  </div>
                  {ctx.canSell || ctx.canObjectives ? (
                    <div className="mt-2">
                      <OpsDrawer label="Changer le rythme" variant="ghost" size="sm" icon="edit" title={`Rythme de passage · ${customer.name}`}>
                        <OpsForm action={updateVisitFrequencyAction} submit="Enregistrer">
                          <input type="hidden" name="id" value={customer.id} />
                          <Field label="Fréquence">
                            <select name="visitEveryDays" defaultValue={customer.visitEveryDays} className={fieldClass}>
                              <option value="3">2 fois par semaine</option>
                              <option value="7">1 fois par semaine</option>
                              <option value="14">Toutes les 2 semaines</option>
                              <option value="30">1 fois par mois</option>
                            </select>
                          </Field>
                        </OpsForm>
                      </OpsDrawer>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </OpsPanel>
        </div>

        <OpsDataTable
          title="Performance et contrôle des vendeurs"
          description={`Couverture du portefeuille, visites de la période, points ouverts ce mois, et pointages faits à plus de ${CHECKIN_RADIUS_M} m du client.`}
          empty="Aucun vendeur actif sur la période."
          rows={desk.sellerStats}
          searchable={false}
          actions={
            ctx.canSettings || ctx.canUsers ? (
              <OpsDrawer label="Type de vendeur" variant="secondary" size="sm" icon="none" title="Type de vendeur" description="Pour filtrer ambulant, showroom ou superviseur.">
                <OpsForm action={saveSellerProfileAction} submit="Enregistrer">
                  <Field label="Utilisateur">
                    <SearchSelect name="userId" options={desk.sellers.map((seller) => ({ value: seller.id, label: `${seller.label}` }))} required />
                  </Field>
                  <FieldGrid>
                    <Field label="Type">
                      <select name="kind" className={fieldClass}>
                        <option value="AMBULANT">Ambulant</option>
                        <option value="SHOWROOM">Showroom</option>
                        <option value="SUPERVISEUR">Superviseur</option>
                        <option value="AUTRE">Autre</option>
                      </select>
                    </Field>
                    <Field label="Libellé">
                      <input name="label" className={fieldClass} placeholder="Zone Gafsa" />
                    </Field>
                  </FieldGrid>
                </OpsForm>
              </OpsDrawer>
            ) : null
          }
          columns={[
            {
              key: "seller",
              header: "Vendeur",
              cell: (row) => (
                <span className="flex items-center gap-2.5">
                  <OpsAvatar name={row.label} size="sm" />
                  <span>
                    <span className="block font-semibold text-slate-900">{row.label}</span>
                    <span className="block text-xs capitalize text-slate-400">{row.kind.toLowerCase()}</span>
                  </span>
                </span>
              ),
            },
            { key: "portfolio", header: "Clients", className: "text-right tabular-nums", cell: (row) => row.portfolio },
            {
              key: "cov",
              header: "À temps",
              cell: (row) => <OpsBadge tone={row.coverageBp >= 7000 ? "good" : row.coverageBp >= 4000 ? "warn" : "danger"}>{formatBp(row.coverageBp)}</OpsBadge>,
            },
            { key: "visits", header: "Visites", className: "text-right tabular-nums", cell: (row) => row.visits },
            { key: "opened", header: "Ouverts", className: "text-right tabular-nums", cell: (row) => row.openedMonth },
            {
              key: "gps",
              header: "Contrôle GPS",
              cell: (row) => {
                const gps = gpsBySeller.get(row.id)
                const sold = salesGps.get(row.id)
                if ((!gps || gps.visits === 0) && !sold) return <span className="text-xs text-slate-400">—</span>
                return (
                  <div className="flex flex-wrap gap-1">
                    {gps?.visits ? <OpsBadge tone="good">{gps.ok} visite(s) sur place</OpsBadge> : null}
                    {gps?.far ? <OpsBadge tone="danger">{gps.far} visite(s) loin</OpsBadge> : null}
                    {gps?.none ? <OpsBadge tone="warn">{gps.none} visite(s) sans GPS</OpsBadge> : null}
                    {sold?.far ? <OpsBadge tone="danger">{sold.far} vente(s) loin du client</OpsBadge> : null}
                    {sold?.none ? <OpsBadge tone="warn">{sold.none} vente(s) sans GPS</OpsBadge> : null}
                  </div>
                )
              },
            },
          ]}
        />

        <IfPage path="/terrain">
        <p className="text-sm text-slate-500">
          Pour vendre pendant la tournée :{" "}
          <a href={href("/terrain")} className="font-semibold text-violet-700 hover:underline">
            écran Vendre
          </a>
          .
        </p>
        </IfPage>
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
