import Link from "next/link"
import { listAdminShopCategories } from "@/app/actions/amen-shop-admin"
import { ShopProductForm } from "@/app/admin/gros/_components/ShopProductForm"
import { shopAdminCategoryOptions } from "@/app/admin/gros/_components/shop-admin-utils"

export const dynamic = "force-dynamic"

export default async function NewShopRetailProductPage() {
  const categories = await listAdminShopCategories()
  const options = shopAdminCategoryOptions(categories)

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/gros/detail/produits" className="text-sm text-[#fd5300] underline">
          ← Produits détail
        </Link>
        <h1 className="mt-2 text-3xl text-[#020d1e]">Nouveau produit détail</h1>
        <p className="mt-1 text-sm text-slate-600">
          Après enregistrement, ajoutez les photos sur la page d’édition (stockage Vercel Blob).
        </p>
      </div>
      {options.length ? (
        <ShopProductForm channel="retail" categories={options} />
      ) : (
        <p className="text-sm text-slate-500">Créez d’abord une catégorie dans le catalogue gros.</p>
      )}
    </div>
  )
}
