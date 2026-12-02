import type { ShopText } from "@/lib/amen-shop-catalog"

export type ShopCartProduct = {
  id: string
  channel: "retail" | "wholesale"
  name: ShopText
  spec: ShopText
  priceTnd: number
  image: string
}

export type ShopCartProductLookup =
  | { id: string; status: "ok"; product: ShopCartProduct }
  | { id: string; status: "missing" }
  | { id: string; status: "error" }

export async function lookupShopCartProduct(id: string): Promise<ShopCartProductLookup> {
  try {
    const res = await fetch(`/api/shop/products/${id}`)
    if (res.status === 404) return { id, status: "missing" }
    const data = (await res.json()) as {
      ok?: boolean
      product?: ShopCartProduct
    }
    if (!res.ok || !data.ok || !data.product) return { id, status: "missing" }
    return { id, status: "ok", product: data.product }
  } catch {
    return { id, status: "error" }
  }
}

export async function fetchShopCartProduct(id: string): Promise<ShopCartProduct | null> {
  const result = await lookupShopCartProduct(id)
  return result.status === "ok" ? result.product : null
}

export async function fetchShopCartProducts(ids: string[]) {
  const unique = [...new Set(ids)]
  const lookups = await Promise.all(unique.map((id) => lookupShopCartProduct(id)))
  return Object.fromEntries(
    lookups
      .filter((row): row is Extract<ShopCartProductLookup, { status: "ok" }> => row.status === "ok")
      .map((row) => [row.id, row.product]),
  )
}

export async function lookupShopCartProducts(ids: string[]) {
  const unique = [...new Set(ids)]
  return Promise.all(unique.map((id) => lookupShopCartProduct(id)))
}
