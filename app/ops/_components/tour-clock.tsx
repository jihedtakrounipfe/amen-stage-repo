"use client"

import { useEffect, useState } from "react"

function pad(value: number) {
  return value.toString().padStart(2, "0")
}

/** Durée écoulée « 02:14:07 ». */
export function elapsedLabel(fromMs: number, toMs: number) {
  const total = Math.max(0, Math.floor((toMs - fromMs) / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
}

/**
 * Chronomètre de la tournée : avance chaque seconde tant que la tournée est en cours,
 * s'arrête sur la durée finale une fois close.
 */
export function TourClock({
  startedAt,
  endedAt = null,
  tone = "light",
  size = "lg",
}: {
  startedAt: string
  endedAt?: string | null
  tone?: "light" | "dark"
  size?: "lg" | "sm"
}) {
  const from = new Date(startedAt).getTime()
  const end = endedAt ? new Date(endedAt).getTime() : null
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    setNow(Date.now())
    if (end) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [end])
  const label = now === null && !end ? "--:--:--" : elapsedLabel(from, end ?? now ?? from)
  const startLabel = new Date(startedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Tunis" })
  return (
    <span className="inline-flex items-center gap-2" aria-live="off">
      {!end ? (
        <span className="relative flex h-2.5 w-2.5">
          <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${tone === "light" ? "bg-white" : "bg-emerald-400"}`} />
          <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${tone === "light" ? "bg-white" : "bg-emerald-500"}`} />
        </span>
      ) : null}
      <span className={`font-mono font-bold tabular-nums tracking-tight ${size === "lg" ? "text-3xl sm:text-4xl" : "text-base"}`}>{label}</span>
      <span className={`text-xs ${tone === "light" ? "text-white/75" : "text-slate-500"}`}>depuis {startLabel}</span>
    </span>
  )
}
