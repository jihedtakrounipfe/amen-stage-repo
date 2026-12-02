export const SHOP_CART_STORAGE_KEY = "amen-shop-cart-v1"

export type ShopCartLine = {
  productId: string
  quantity: number
}

export function parseShopCart(raw: string | null): ShopCartLine[] {
  if (!raw) return []
  try {
    const data = JSON.parse(raw) as unknown
    if (!Array.isArray(data)) return []
    return data
      .filter(
        (item): item is ShopCartLine =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as ShopCartLine).productId === "string" &&
          typeof (item as ShopCartLine).quantity === "number" &&
          (item as ShopCartLine).quantity > 0,
      )
      .map((item) => ({
        productId: item.productId,
        quantity: Math.min(99, Math.max(1, Math.floor(item.quantity))),
      }))
  } catch {
    return []
  }
}

export function shopCartItemCount(lines: ShopCartLine[]) {
  return lines.reduce((sum, line) => sum + line.quantity, 0)
}
