/** Échéancier fournisseur : découpage d'une facture et suivi des échéances. */

export type DueInput = { dueDate: Date; pct: number; method: string; reference: string | null }
export type DueRow = { id: string; dueDate: Date; amountMillimes: number; method: string; reference: string | null }
export type DueState = "soldee" | "partielle" | "ouverte"
export type DueBucket = "retard" | "semaine" | "mois" | "plus_tard"

const DAY = 86_400_000

/** Montants de chaque échéance à partir des pourcentages ; la dernière prend l'arrondi. */
export function buildSchedule(totalMillimes: number, rows: DueInput[]) {
  const valid = rows.filter((row) => row.pct > 0 && !Number.isNaN(row.dueDate.getTime())).sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
  const pctSum = valid.reduce((sum, row) => sum + row.pct, 0)
  if (!valid.length) return []
  if (Math.abs(pctSum - 100) > 0.01) throw new Error(`Les échéances font ${pctSum} % au lieu de 100 %`)
  let allocated = 0
  return valid.map((row, index) => {
    const amount = index === valid.length - 1 ? totalMillimes - allocated : Math.round((totalMillimes * row.pct) / 100)
    allocated += amount
    return { dueDate: row.dueDate, amountMillimes: amount, method: row.method, reference: row.reference }
  })
}

/** État de chaque échéance : les règlements soldent les échéances dans l'ordre des dates. */
export function dueStates<T extends DueRow>(dues: T[], settledMillimes: number) {
  let left = Math.max(0, settledMillimes)
  return [...dues]
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
    .map((due) => {
      const covered = Math.min(due.amountMillimes, left)
      left -= covered
      const remaining = due.amountMillimes - covered
      const state: DueState = remaining <= 0 ? "soldee" : covered > 0 ? "partielle" : "ouverte"
      return { ...due, covered, remaining, state }
    })
}

export function dueBucket(dueDate: Date, now = new Date()): DueBucket {
  const diff = dueDate.getTime() - now.getTime()
  if (diff < -DAY / 2) return "retard"
  if (diff <= 7 * DAY) return "semaine"
  if (diff <= 31 * DAY) return "mois"
  return "plus_tard"
}

export const DUE_BUCKET_LABEL: Record<DueBucket, string> = {
  retard: "En retard",
  semaine: "Sous 7 jours",
  mois: "Sous 30 jours",
  plus_tard: "Plus tard",
}

/** Lit l'échéancier envoyé par le formulaire (champs dueDate0, duePct0, dueMethod0, dueRef0…). */
export function readScheduleForm(formData: FormData, max = 12): DueInput[] {
  const rows: DueInput[] = []
  for (let index = 0; index < max; index += 1) {
    const date = String(formData.get(`dueDate${index}`) || "")
    const pct = Number(String(formData.get(`duePct${index}`) || "").replace(",", "."))
    if (!date || !pct) continue
    rows.push({
      dueDate: new Date(`${date}T12:00:00Z`),
      pct,
      method: String(formData.get(`dueMethod${index}`) || "TRANSFER"),
      reference: String(formData.get(`dueRef${index}`) || "") || null,
    })
  }
  return rows
}
