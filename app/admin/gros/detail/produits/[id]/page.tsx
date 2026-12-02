import Link from "next/link"
import { notFound } from "next/navigation"
import { getAdminShopProduct, listAdminShopCategories } from "@/app/actions/amen-shop-admin"
import { ShopProductForm, productToFormValues } from "@/app/admin/gros/_components/ShopProductForm"
import { ShopProductImageManager } from "@/app/admin/gros/_components/ShopProductImageManager"
import { shopJsonFr, shopAdminCategoryOptions } from "@/app/admin/gros/_components/shop-admin-utils"

export const dynamic = "force-dynamic"

export default async function EditShopRetailProductPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [{ product, images }, categories] = await Promise.all([
    getAdminShopProduct(id),
    listAdminShopCategories(),
  ])

  if (!product || product.channel !== "retail") notFound()

  const options = shopAdminCategoryOptions(categories)

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/gros/detail/produits" className="text-sm text-[#fd5300] underline">
          ← Produits détail
        </Link>
        <h1 className="mt-2 text-3xl text-[#020d1e]">Modifier — {shopJsonFr(product.name)}</h1>
      </div>
      <ShopProductForm
        channel="retail"
        categories={options}
        product={productToFormValues(product)}
      />
      <ShopProductImageManager productId={product.id} images={images} />
    </div>
  )
}
