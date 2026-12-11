import { headers } from "next/headers"
import { isGrosPublicHost, toGrosPublicPath } from "@/lib/gros-host"
import { safeInternalPath } from "@/lib/appsec-paths"

export async function grosPath(path: string) {
  const host = (await headers()).get("host")
  return toGrosPublicPath(path, isGrosPublicHost(host))
}

/** Évite les redirections ouvertes après connexion Amen Shop. */
export function safeGrosNextPath(next: string | undefined, fallback: string) {
  return safeInternalPath(next, fallback)
}
