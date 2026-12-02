import { headers } from "next/headers"
import {
  isTritonisShopPublicHost,
  toTritonisShopPublicPath,
  TRITONIS_SHOP_ROUTE_PREFIX,
} from "@/lib/tritonis-shop-host"

export async function tritonisShopPath(path: string) {
  const host = (await headers()).get("host")
  const onShopHost = isTritonisShopPublicHost(host)
  return toTritonisShopPublicPath(path, onShopHost)
}

export function tritonisShopInternalPath(path: string) {
  if (path.startsWith(TRITONIS_SHOP_ROUTE_PREFIX)) return path
  if (path === "/") return TRITONIS_SHOP_ROUTE_PREFIX
  return `${TRITONIS_SHOP_ROUTE_PREFIX}${path.startsWith("/") ? path : `/${path}`}`
}

/** Évite les redirections ouvertes après connexion. */
export function safeTritonisShopNextPath(next: string | undefined, fallback: string) {
  if (!next) return fallback
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback
  if (next.includes("://")) return fallback
  return next
}
