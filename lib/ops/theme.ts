/** Design tokens ERP Amen Ops — navy / cyan professionnel (Tunisie). */
export const OPS_THEME = {
  ink: "#0f172a",
  inkSoft: "#1e293b",
  panel: "#ffffff",
  canvas: "#f1f5f9",
  line: "#e2e8f0",
  muted: "#64748b",
  text: "#0f172a",
  accent: "#7c3aed",
  accentSoft: "#ecfeff",
  good: "#047857",
  warn: "#b45309",
  danger: "#b91c1c",
  sidebar: "#0f172a",
  sidebarText: "#e2e8f0",
  sidebarMuted: "#94a3b8",
} as const

export const AVATAR_PALETTE = [
  "#7c3aed",
  "#0369a1",
  "#4338ca",
  "#047857",
  "#b45309",
  "#be123c",
  "#0f766e",
  "#1d4ed8",
] as const

export function avatarColor(seed: string) {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length]
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}
