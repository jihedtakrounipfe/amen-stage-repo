import Link from "next/link"
import { notFound } from "next/navigation"
import {
  getTritonisShopAdminProduct,
  listTritonisShopAdminCategories,
  listTritonisShopAdminProductImages,
} from "@/app/actions/tritonis-shop-admin"
import { categoryLabel } from "@/lib/tritonis-shop"
import { TritonisShopProductForm } from "../../_components/TritonisShopProductForm"
import { TritonisShopProductImageManager } from "../../_components/TritonisShopProductImageManager"

export const dynamic = "force-dynamic"

export default async function EditTritonisShopProductPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [product, categories, images] = await Promise.all([
    getTritonisShopAdminProduct(id),
    listTritonisShopAdminCategories(),
    listTritonisShopAdminProductImages(id),
  ])
  if (!product) notFound()

  const options = categories.map((c) => ({
    slug: c.slug,
    label: categoryLabel(c.name),
    parentSlug: c.parentSlug,
  }))

  return (
    <div className="space-y-6">
      <Link href="/admin/tritonis-shop/produits" className="text-sm text-[#f05a28] hover:underline">
        ← Produits
      </Link>
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Modifier le produit</h1>
      <TritonisShopProductImageManager productId={product.id} images={images} />
      <TritonisShopProductForm categories={options} product={product} />
    </div>
  )
}
