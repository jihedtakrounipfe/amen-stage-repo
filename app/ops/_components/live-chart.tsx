"use client"

import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { formatTnd } from "@/lib/ops/money"

const COLORS = { ht: "#7c3aed", gross: "#047857", grid: "#e2e8f0", text: "#64748b" }

export function LiveMonthChart({ data, showGross = true }: { data: Array<{ day: string; ht: number; gross: number }>; showGross?: boolean }) {
  if (data.every((row) => row.ht === 0 && row.gross === 0)) {
    return <p className="py-10 text-center text-sm text-slate-500">Aucune vente ce mois-ci pour l’instant.</p>
  }
  const rows = data.map((row) => ({ day: row.day, ht: row.ht / 1000, gross: row.gross / 1000 }))
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: COLORS.ht }} /> CA HT
        </span>
        {showGross ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded" style={{ backgroundColor: COLORS.gross }} /> Marge brute
          </span>
        ) : null}
      </div>
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={COLORS.grid} vertical={false} />
            <XAxis dataKey="day" tick={{ fontSize: 11, fill: COLORS.text }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
            <YAxis
              tick={{ fontSize: 11, fill: COLORS.text }}
              tickLine={false}
              axisLine={false}
              width={44}
              tickFormatter={(value: number) => (Math.abs(value) >= 1000 ? `${Math.round(value / 1000)}k` : String(Math.round(value)))}
            />
            <Tooltip
              formatter={(value, name) => [formatTnd(Number(value) * 1000), name === "ht" ? "CA HT" : "Marge brute"]}
              labelFormatter={(label) => `Jour ${label}`}
              contentStyle={{ borderRadius: 8, borderColor: COLORS.grid, fontSize: 12 }}
            />
            <Bar dataKey="ht" fill={COLORS.ht} radius={[3, 3, 0, 0]} maxBarSize={22} />
            {showGross ? <Line dataKey="gross" stroke={COLORS.gross} strokeWidth={2} dot={false} type="monotone" /> : null}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
