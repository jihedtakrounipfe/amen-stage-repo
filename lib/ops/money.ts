/** Millimes tunisiens : 1 TND = 1 000 millimes. Calculs entiers. */

export function tndToMillimes(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round(value * 1000)
}

export function millimesToTnd(millimes: number): number {
  return millimes / 1000
}

export function formatTnd(millimes: number): string {
  const sign = millimes < 0 ? "-" : ""
  const abs = Math.abs(Math.round(millimes))
  const dinars = Math.floor(abs / 1000)
  const milli = abs % 1000
  const grouped = dinars.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")
  return `${sign}${grouped},${milli.toString().padStart(3, "0")} TND`
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
