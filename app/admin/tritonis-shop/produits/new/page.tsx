import Link from "next/link"
import { listTritonisShopAdminCategories } from "@/app/actions/tritonis-shop-admin"
import { categoryLabel } from "@/lib/tritonis-shop"
import { TritonisShopProductForm } from "../../_components/TritonisShopProductForm"

export const dynamic = "force-dynamic"

export default async function NewTritonisShopProductPage() {
  const categories = await listTritonisShopAdminCategories()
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
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Nouveau produit</h1>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        Enregistrez d’abord le produit — vous pourrez ensuite ajouter les photos (Vercel Blob) sur la page d’édition.
      </p>
      <TritonisShopProductForm categories={options} />
    </div>
  )
}
