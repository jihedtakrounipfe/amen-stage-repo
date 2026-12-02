"use client"

import { ComposedChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine, Area } from "recharts"

interface ChartData {
  date: string
  ventes: number
  revenus: number
  depenses: number
  gainsNets: number
}

interface NetProfitChartProps {
  data: ChartData[]
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const value = payload[0].value as number
    const isPositive = value >= 0
    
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
            <span className={`text-sm font-semibold ${isPositive ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>
              {value >= 0 ? "+" : ""}{value.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
            </span>
          </div>
        ))}
      </div>
    )
  }
  return null
}

export function NetProfitChart({ data }: NetProfitChartProps) {
  // Préparer les données avec des valeurs positives et négatives séparées
  const dataWithZones = data.map(d => ({
    ...d,
    gainsPositifs: d.gainsNets >= 0 ? d.gainsNets : 0,
    gainsNegatifs: d.gainsNets < 0 ? d.gainsNets : 0,
  }))
  
  return (
    <ResponsiveContainer width="100%" height={300}>
      <ComposedChart 
        data={dataWithZones}
        margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
      >
        <defs>
          <linearGradient id="colorGainsPositifs" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="colorGainsNegatifs" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.4} />
            <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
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
          tickFormatter={(value) => {
            if (value === 0) return "0"
            if (Math.abs(value) >= 1000) {
              return `${(value / 1000).toFixed(0)}K`
            }
            return value.toLocaleString("fr-FR", { maximumFractionDigits: 0 })
          }}
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend 
          wrapperStyle={{ paddingTop: "20px" }}
          iconType="circle"
        />
        <ReferenceLine 
          y={0} 
          stroke="#64748b" 
          strokeDasharray="3 3" 
          strokeWidth={2}
          className="opacity-50"
        />
        {/* Zone positive */}
        <Area
          type="monotone"
          dataKey="gainsPositifs"
          stroke="none"
          fill="url(#colorGainsPositifs)"
          name=""
          isAnimationActive={false}
        />
        {/* Zone négative */}
        <Area
          type="monotone"
          dataKey="gainsNegatifs"
          stroke="none"
          fill="url(#colorGainsNegatifs)"
          name=""
          isAnimationActive={false}
        />
        {/* Ligne principale */}
        <Line
          type="monotone"
          dataKey="gainsNets"
          stroke="#10b981"
          strokeWidth={3}
          name="Gains nets"
          dot={(props: any) => {
            const value = dataWithZones[props.index]?.gainsNets || 0
            return (
              <circle
                cx={props.cx}
                cy={props.cy}
                r={5}
                fill={value >= 0 ? "#10b981" : "#ef4444"}
                stroke="#fff"
                strokeWidth={2}
              />
            )
          }}
          activeDot={{ r: 7 }}
        />
      </ComposedChart>
    </ResponsiveContainer>
  )
}
