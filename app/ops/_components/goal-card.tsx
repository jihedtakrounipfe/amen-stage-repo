import type { GoalRow } from "@/lib/ops/objective-board"
import { formatBp } from "@/lib/ops/live"

export function goalValue(row: Pick<GoalRow, "money" | "metric">, value: number) {
  if (row.money) return `${Math.round(value / 1000).toLocaleString("fr-FR")} TND`
  const unit = row.metric === "QUANTITY" ? "u." : row.metric === "VISITS" ? "visites" : "clients"
  return `${Math.round(value).toLocaleString("fr-FR")} ${unit}`
}

/** Petite courbe : réalisé cumulé (plein) et rythme attendu (pointillés). */
export function GoalSpark({ row, height = 44 }: { row: GoalRow; height?: number }) {
  const width = 160
  const buckets = row.expectedSeries.length || 1
  const max = Math.max(row.target, ...row.series, 1)
  const x = (index: number) => (buckets <= 1 ? width : (index / (buckets - 1)) * width)
  const y = (value: number) => height - 2 - (Math.max(0, value) / max) * (height - 4)
  const line = row.series.map((value, index) => `${index ? "L" : "M"}${x(index).toFixed(1)},${y(value).toFixed(1)}`).join(" ")
  const expected = `M0,${y(0).toFixed(1)} L${width},${y(row.target).toFixed(1)}`
  const color = row.pace.done ? "#059669" : row.pace.behind ? "#e11d48" : "#7c3aed"
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-11 w-full" preserveAspectRatio="none" aria-hidden>
      <path d={expected} fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
      {row.series.length ? (
        <>
          <path d={`${line} L${x(row.series.length - 1).toFixed(1)},${height} L0,${height} Z`} fill={color} opacity="0.08" />
          <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </>
      ) : null}
    </svg>
  )
}

/** Une ligne d'objectif : réalisé, barre avec le repère « rythme attendu », ce qu'il faut par jour. */
export function GoalLine({ row, actions }: { row: GoalRow; actions?: React.ReactNode }) {
  const pct = Math.min(100, row.pace.progressBp / 100)
  const expectedPct = row.target > 0 ? Math.min(100, (row.pace.expected / row.target) * 100) : 0
  const tone = row.pace.done ? "bg-emerald-500" : row.pace.behind ? "bg-rose-500" : "bg-violet-600"
  const status = row.pace.done ? "Atteint" : row.pace.behind ? "En retard" : row.pace.lead >= 0 ? "En avance" : "Dans le rythme"
  const statusTone = row.pace.done ? "bg-emerald-50 text-emerald-700" : row.pace.behind ? "bg-rose-50 text-rose-700" : "bg-violet-50 text-violet-700"
  return (
    <div className="grid gap-3 py-4 sm:grid-cols-[1fr_10rem] sm:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold text-slate-900">
            {row.metricLabel}
            {row.productName ? <span className="font-normal text-slate-500"> · {row.productName}</span> : null}
          </p>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusTone}`}>{status}</span>
          {actions ? <span className="ml-auto flex items-center gap-1">{actions}</span> : null}
        </div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 text-sm">
          <span className="text-xl font-bold tabular-nums text-slate-900">{formatBp(row.pace.progressBp)}</span>
          <span className="text-slate-500">
            {goalValue(row, row.actual)} sur {goalValue(row, row.target)}
          </span>
        </div>
        <div className="relative mt-2 h-2.5 rounded-full bg-slate-100">
          <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
          {!row.pace.done && expectedPct > 0 && expectedPct < 100 ? (
            <span className="absolute -top-1 w-0.5 rounded bg-slate-500" style={{ left: `${expectedPct}%`, height: "18px" }} title="Rythme attendu aujourd’hui" />
          ) : null}
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          {row.pace.done
            ? `Cible dépassée de ${goalValue(row, row.actual - row.target)}.`
            : row.pace.daysLeft <= 0
              ? `Période terminée · manque ${goalValue(row, row.target - row.actual)}.`
              : `Il faut ${goalValue(row, row.pace.perDayNeeded)} par jour (${row.pace.daysLeft} j restants) · ${
                  row.pace.lead >= 0 ? `avance de ${goalValue(row, row.pace.lead)}` : `retard de ${goalValue(row, -row.pace.lead)}`
                } sur le rythme · fin estimée ${goalValue(row, row.pace.projected)}`}
          {row.note ? ` · ${row.note}` : ""}
        </p>
      </div>
      <div className="hidden sm:block">
        <GoalSpark row={row} />
      </div>
    </div>
  )
}
