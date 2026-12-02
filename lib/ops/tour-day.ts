import { prisma } from "@/lib/prisma"
import { tnDayRange } from "@/lib/ops/live"

/** Tournée du jour, telle que l'écran du vendeur en a besoin. */
export type DayTour = {
  id: string
  name: string
  status: string
  locationId: string
  startedAt: Date | null
  endedAt: Date | null
  startKm: number | null
  endKm: number | null
}

/** Où en est la journée du vendeur : rien démarré, tournée en cours, ou terminée. */
export type TourPhase = "NOT_STARTED" | "IN_PROGRESS" | "DONE"

export function tourPhase(tour: Pick<DayTour, "status" | "startedAt"> | null | undefined): TourPhase {
  if (!tour || !tour.startedAt || tour.status === "PLANNED" || tour.status === "CANCELLED") return "NOT_STARTED"
  return tour.status === "DONE" ? "DONE" : "IN_PROGRESS"
}

/**
 * Une vente terrain est permise pendant la tournée : démarrée, pas encore close
 * (une vente faite hors ligne avant la clôture reste valable quand elle arrive après).
 */
export function tourCoversSale(tour: Pick<DayTour, "status" | "startedAt" | "endedAt"> | null | undefined, at: Date) {
  const phase = tourPhase(tour)
  if (phase === "IN_PROGRESS") return true
  if (phase === "DONE") return Boolean(tour?.endedAt && tour.endedAt.getTime() >= at.getTime())
  return false
}

/** Contrôle du compteur : jamais en dessous du dernier relevé, et pas plus de 2 000 km d'un coup. */
export function checkOdometer(km: number | null, previous: number | null | undefined, label = "compteur") {
  if (km === null || !Number.isFinite(km) || km < 0) return `Indiquez le ${label} de la voiture (en km)`
  if (previous != null && km < previous) return `Le ${label} (${km.toLocaleString("fr-FR")} km) est plus petit que le dernier relevé (${previous.toLocaleString("fr-FR")} km) : vérifiez`
  if (previous != null && km - previous > 2000) return `Plus de 2 000 km depuis le dernier relevé (${previous.toLocaleString("fr-FR")} km) : vérifiez le ${label}`
  return null
}

/** Lit « 123 456 » ou « 123456 » ; vide = null. */
export function readKm(value: FormDataEntryValue | null) {
  const text = String(value ?? "").replace(/[\s.  ]/g, "")
  if (!text) return null
  const km = Math.round(Number(text))
  return Number.isFinite(km) ? km : Number.NaN
}

/** Tournée du jour du vendeur (la plus récente, hors annulées). */
export async function dayTourOf(userId: string, at = new Date()): Promise<DayTour | null> {
  const day = tnDayRange(at)
  return prisma.opsTour.findFirst({
    where: { sellerUserId: userId, date: { gte: day.from, lt: day.to }, status: { not: "CANCELLED" } },
    orderBy: [{ startedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
    select: { id: true, name: true, status: true, locationId: true, startedAt: true, endedAt: true, startKm: true, endKm: true },
  })
}

/**
 * Empreinte de la journée pour la préparation hors réseau : elle change quand la tournée démarre,
 * quand une nouvelle séance commence ou quand un chargement est reçu (le stock de la voiture a changé).
 */
export function offlineStamp(tour: { id: string; status: string } | null | undefined, sortie: { id: string; receivedAt: Date | null } | null | undefined) {
  return [tour?.id ?? "-", tour?.status ?? "-", sortie?.id ?? "-", sortie?.receivedAt ? sortie.receivedAt.getTime() : "-"].join(":")
}
