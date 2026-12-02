"use client"

import { ShopAddToCartButton } from "./add-to-cart-button"

export function ShopProductRetailActions({ productId }: { productId: string }) {
  return (
    <div className="mt-8">
      <ShopAddToCartButton productId={productId} className="w-full sm:w-auto" />
    </div>
  )
}
