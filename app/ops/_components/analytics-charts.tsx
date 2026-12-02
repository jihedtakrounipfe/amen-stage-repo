"use client"

import { useMemo, useState } from "react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { formatTnd } from "@/lib/ops/money"

export const OPS_CHART = {
  gros: "#7c3aed",
  voitures: "#1d4ed8",
  detail: "#047857",
  sourcing: "#b45309",
  collected: "#0f766e",
  due: "#b45309",
  grid: "#e2e8f0",
  text: "#64748b",
}

type ActivityPoint = {
  key: string
  label: string
  ht: number
  margin: number
  collected: number
  due: number
  count: number
}

type DayPoint = {
  day: string
  ht: number
  collected: number
}

export function OpsAnalyticsCharts({
  byActivity,
  byDay,
  collectionRateBp,
}: {
  byActivity: ActivityPoint[]
  byDay: DayPoint[]
  collectionRateBp: number
}) {
  const pie = useMemo(
    () =>
      byActivity
        .filter((row) => row.ht > 0)
        .map((row) => ({
          name: row.label,
          value: row.ht / 1000,
          color: OPS_CHART[row.key.toLowerCase() as keyof typeof OPS_CHART] || OPS_CHART.gros,
        })),
    [byActivity],
  )

  const bars = byActivity.map((row) => ({
    name: row.label,
    "Chiffre HT": row.ht / 1000,
    "Marge brute": row.margin / 1000,
    "Encaissé": row.collected / 1000,
  }))

  const area = byDay.map((row) => ({
    day: row.day,
    "Chiffre HT": row.ht / 1000,
    "Encaissements": row.collected / 1000,
  }))

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <article className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-sm">
        <h3 className="font-semibold">Chiffre et marge par activité</h3>
        <p className="mt-1 text-sm text-[#475569]">Comparaison du mois en cours, en dinars.</p>
        <div className="mt-4 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bars}>
              <CartesianGrid stroke={OPS_CHART.grid} strokeDasharray="3 3" />
              <XAxis dataKey="name" tick={{ fill: OPS_CHART.text, fontSize: 12 }} />
              <YAxis tick={{ fill: OPS_CHART.text, fontSize: 12 }} />
              <Tooltip formatter={(value: number) => `${Number(value).toLocaleString("fr-TN")} TND`} />
              <Legend />
              <Bar dataKey="Chiffre HT" fill={OPS_CHART.gros} radius={[6, 6, 0, 0]} />
              <Bar dataKey="Marge brute" fill={OPS_CHART.detail} radius={[6, 6, 0, 0]} />
              <Bar dataKey="Encaissé" fill={OPS_CHART.collected} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </article>

      <article className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-sm">
        <h3 className="font-semibold">Répartition du chiffre</h3>
        <p className="mt-1 text-sm text-[#475569]">Part de chaque activité dans le CA HT.</p>
        <div className="mt-4 h-72">
          {pie.length === 0 ? (
            <p className="flex h-full items-center justify-center text-sm text-[#64748b]">Pas encore de ventes ce mois.</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pie} dataKey="value" nameKey="name" innerRadius={58} outerRadius={96} paddingAngle={3}>
                  {pie.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => `${Number(value).toLocaleString("fr-TN")} TND`} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
        <p className="text-sm text-[#475569]">
          Taux d&apos;encaissement du mois : {(collectionRateBp / 100).toFixed(0)} %
        </p>
      </article>

      <article className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-sm lg:col-span-2">
        <h3 className="font-semibold">Rythme journalier</h3>
        <p className="mt-1 text-sm text-[#475569]">Chiffre HT et encaissements jour par jour.</p>
        <div className="mt-4 h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={area}>
              <defs>
                <linearGradient id="opsHt" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={OPS_CHART.gros} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={OPS_CHART.gros} stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="opsCash" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={OPS_CHART.collected} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={OPS_CHART.collected} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={OPS_CHART.grid} strokeDasharray="3 3" />
              <XAxis dataKey="day" tick={{ fill: OPS_CHART.text, fontSize: 12 }} />
              <YAxis tick={{ fill: OPS_CHART.text, fontSize: 12 }} />
              <Tooltip formatter={(value: number) => `${Number(value).toLocaleString("fr-TN")} TND`} />
              <Legend />
              <Area type="monotone" dataKey="Chiffre HT" stroke={OPS_CHART.gros} fill="url(#opsHt)" strokeWidth={2} />
              <Area type="monotone" dataKey="Encaissements" stroke={OPS_CHART.collected} fill="url(#opsCash)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </article>
    </div>
  )
}

export function OpsKpi({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string
  value: string
  hint?: string
  tone?: "default" | "good" | "warn" | "accent"
}) {
  const toneClass =
    tone === "good"
      ? "border-emerald-200 bg-emerald-50"
      : tone === "warn"
        ? "border-amber-200 bg-amber-50"
        : tone === "accent"
          ? "border-[#0f172a] bg-[#0f172a] text-[#f8fafc]"
          : "border-[#e2e8f0] bg-white"
  return (
    <article className={`rounded-2xl border p-4 shadow-sm ${toneClass}`}>
      <p className="text-xs uppercase tracking-[0.16em] opacity-70">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
      {hint ? <p className="mt-1 text-sm opacity-80">{hint}</p> : null}
    </article>
  )
}

export function useMoneyAxis() {
  const [unit] = useState("TND")
  return unit
}

export function millimesLabel(value: number) {
  return formatTnd(value)
}
