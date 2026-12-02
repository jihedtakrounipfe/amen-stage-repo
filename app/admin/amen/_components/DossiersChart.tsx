"use client"

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Area, AreaChart } from "recharts"

interface ChartData {
  date: string
  dossiers: number
  factures: number
}

interface DossiersChartProps {
  data: ChartData[]
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="rounded-lg border bg-white dark:bg-slate-800 p-3 shadow-lg border-slate-200 dark:border-slate-700">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">{label}</p>
        {payload.map((entry: any, index: number) => (
          <div key={index} className="flex items-center gap-2">
            <div 
              className="h-3 w-3 rounded-full" 
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-sm text-slate-600 dark:text-slate-400">
              {entry.name}:
            </span>
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {entry.value}
            </span>
          </div>
        ))}
      </div>
    )
  }
  return null
}

export function DossiersChart({ data }: DossiersChartProps) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart 
        data={data}
        margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
      >
        <defs>
          <linearGradient id="colorDossiers" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid 
          strokeDasharray="3 3" 
          stroke="currentColor" 
          className="stroke-slate-200 dark:stroke-slate-700 opacity-30"
        />
        <XAxis 
          dataKey="date" 
          tick={{ fill: "currentColor", fontSize: 12 }}
          className="text-slate-600 dark:text-slate-400"
          stroke="currentColor"
          strokeWidth={0.5}
        />
        <YAxis 
          tick={{ fill: "currentColor", fontSize: 12 }}
          className="text-slate-600 dark:text-slate-400"
          stroke="currentColor"
          strokeWidth={0.5}
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend 
          wrapperStyle={{ paddingTop: "20px" }}
          iconType="circle"
        />
        <Area
          type="monotone"
          dataKey="dossiers"
          stroke="#8B5CF6"
          strokeWidth={3}
          fill="url(#colorDossiers)"
          name="Nombre de dossiers"
          dot={{ r: 5, fill: "#8B5CF6", strokeWidth: 2, stroke: "#fff" }}
          activeDot={{ r: 7, fill: "#7C3AED" }}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
