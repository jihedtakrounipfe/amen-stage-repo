import { headers } from "next/headers"
import { isGrosPublicHost, toGrosPublicPath } from "@/lib/gros-host"

export async function grosPath(path: string) {
  const host = (await headers()).get("host")
  return toGrosPublicPath(path, isGrosPublicHost(host))
}

/** Évite les redirections ouvertes après connexion Amen Shop. */
export function safeGrosNextPath(next: string | undefined, fallback: string) {
  if (!next) return fallback
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback
  if (next.includes("://")) return fallback
  return next
}
