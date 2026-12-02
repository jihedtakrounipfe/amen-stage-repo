import { NextResponse } from "next/server"
import { getShopCatalog } from "@/lib/shop-catalog-server"

export const runtime = "nodejs"

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params
  const catalog = await getShopCatalog()
  const product = catalog.products.find((item) => item.id === id)
  if (!product) {
    return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 })
  }

  return NextResponse.json({
    ok: true,
    product: {
      id: product.id,
      channel: product.channel,
      name: product.name,
      spec: product.spec,
      priceTnd: product.priceTnd,
      image: product.image,
    },
  })
}
