"use client"

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from "recharts"

interface ChartData {
  date: string
  dossiers: number
  factures: number
}

interface FacturesChartProps {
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
              {entry.value.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TND
            </span>
          </div>
        ))}
      </div>
    )
  }
  return null
}

export function FacturesChart({ data }: FacturesChartProps) {
  
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart 
        data={data}
        margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
      >
        <defs>
          <linearGradient id="colorFactures" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8B5CF6" stopOpacity={1} />
            <stop offset="100%" stopColor="#7C3AED" stopOpacity={0.8} />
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
          tickFormatter={(value) => `${(value / 1000).toFixed(0)}K`}
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend 
          wrapperStyle={{ paddingTop: "20px" }}
          iconType="square"
        />
        <Bar 
          dataKey="factures" 
          name="Factures (TND)"
          radius={[8, 8, 0, 0]}
        >
          {data.map((entry, index) => (
            <Cell 
              key={`cell-${index}`} 
              fill="url(#colorFactures)"
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
