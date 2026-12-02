/**
 * Calculs purs du tableau de bord « en direct ».
 * La Tunisie est en UTC+1 toute l'année (pas d'heure d'été) : les bornes de
 * journée et de mois sont calculées ici, et non avec l'heure du serveur (UTC sur Vercel).
 */

export const TN_OFFSET_MS = 60 * 60 * 1000

/** Date du calendrier tunisien (année, mois 1-12, jour) pour un instant donné. */
export function tnCalendar(now = new Date()) {
  const shifted = new Date(now.getTime() + TN_OFFSET_MS)
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  }
}

/** Instant UTC correspondant à minuit, heure de Tunis, du jour donné. */
export function tnMidnight(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month - 1, day) - TN_OFFSET_MS)
}

export function tnDayRange(now = new Date()) {
  const { year, month, day } = tnCalendar(now)
  const from = tnMidnight(year, month, day)
  return { from, to: new Date(from.getTime() + 86_400_000) }
}

export function tnMonthKey(now = new Date()) {
  const { year, month } = tnCalendar(now)
  return `${year}-${String(month).padStart(2, "0")}`
}

export function tnMonthRange(month: string) {
  const [year, mon] = month.split("-").map(Number)
  const daysInMonth = new Date(Date.UTC(year, mon, 0)).getUTCDate()
  return {
    from: tnMidnight(year, mon, 1),
    to: tnMidnight(year, mon + 1, 1),
    daysInMonth,
  }
}

/** Jour du mois (heure de Tunis) d'un instant, ex. "07". */
export function tnDayLabel(date: Date) {
  return String(tnCalendar(date).day).padStart(2, "0")
}

export function tnTimeLabel(date: Date) {
  const { hour, minute } = tnCalendar(date)
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`
}

/** Marge brute d'un document : Σ qté × (PU HT − coût), négative pour un avoir. */
export function documentMargin(doc: {
  kind: string
  lines: Array<{ qty: number; unitHtMillimes: number; costMillimes: number }>
}) {
  const margin = doc.lines.reduce((sum, line) => sum + line.qty * (line.unitHtMillimes - line.costMillimes), 0)
  return doc.kind === "AVOIR" ? -margin : margin
}

/** Signe d'un document dans le CA : l'avoir vient en déduction. */
export function documentSign(kind: string) {
  return kind === "AVOIR" ? -1 : 1
}

/**
 * Marge nette « au fil du mois » : marge brute − charges fixes déjà courues.
 * Les salaires (connus pour le mois entier) sont répartis au prorata des jours écoulés ;
 * les dépenses saisies sont comptées en entier dès leur saisie.
 */
export function liveNet(input: {
  grossMillimes: number
  payrollMonthMillimes: number
  expensesMillimes: number
  dayOfMonth: number
  daysInMonth: number
}) {
  const days = Math.max(1, input.daysInMonth)
  const elapsed = Math.min(Math.max(1, input.dayOfMonth), days)
  const payrollToDate = Math.round((input.payrollMonthMillimes * elapsed) / days)
  const chargesToDate = payrollToDate + input.expensesMillimes
  return {
    payrollToDate,
    chargesToDate,
    netMillimes: input.grossMillimes - chargesToDate,
  }
}

/** Charge fixe par jour (salaires + dépenses du mois) : seuil de marge brute à faire chaque jour. */
export function dailyFixedCost(payrollMonthMillimes: number, expensesMillimes: number, daysInMonth: number) {
  return Math.round((payrollMonthMillimes + expensesMillimes) / Math.max(1, daysInMonth))
}

/** Taux en points de base (10 000 = 100 %). */
export function rateBp(part: number, total: number) {
  if (total <= 0) return 0
  return Math.round((part * 10_000) / total)
}

export function formatBp(bp: number) {
  return `${(bp / 100).toFixed(1).replace(".", ",")} %`
}

/**
 * Paiements recopiés automatiquement lors de la facturation d'un BL :
 * ils ont déjà été comptés sur le BL et ne doivent pas l'être deux fois.
 */
export function isCopiedPayment(
  payment: { paidAt: Date },
  document: { sourceDocumentId: string | null; createdAt: Date },
) {
  if (!document.sourceDocumentId) return false
  return Math.abs(payment.paidAt.getTime() - document.createdAt.getTime()) < 120_000
}

/** Distance en mètres entre deux points GPS (formule de haversine). */
export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6_371_000
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * R * Math.asin(Math.sqrt(h)))
}

/** Seuil au-delà duquel un pointage est considéré comme fait loin du client. */
export const CHECKIN_RADIUS_M = 300

export function formatDistance(meters: number) {
  return meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(1).replace(".", ",")} km`
}
