import { Plus } from "lucide-react"
import { listAdminShopProducts } from "@/app/actions/amen-shop-admin"
import { AdminShopProductList } from "../_components/AdminShopProductList"
import { AdminPageHeader, AdminPrimaryButton } from "../_components/admin-shop-ui"
import { shopJsonFr } from "../_components/shop-admin-utils"

export const dynamic = "force-dynamic"

const BASE_PATH = "/admin/gros/produits"

export default async function AdminShopWholesaleProductsPage() {
  const rows = await listAdminShopProducts("wholesale")
  const products = rows.map((product) => ({
    id: product.id,
    name: shopJsonFr(product.name),
    categoryLabel: shopJsonFr(product.category.name),
    moq: product.moq,
    priceTnd: product.priceTnd,
    isActive: product.isActive,
  }))

  return (
    <div className="space-y-6">
      <AdminPageHeader
        section="Vente en gros"
        title="Produits gros"
        description="Gérez le catalogue professionnel : références, prix, MOQ et visibilité."
        action={
          <AdminPrimaryButton href={`${BASE_PATH}/new`}>
            <Plus className="h-4 w-4" />
            Nouveau produit
          </AdminPrimaryButton>
        }
      />

      <AdminShopProductList
        products={products}
        basePath={BASE_PATH}
        channelLabel="Vente en gros"
        emptyMessage="Aucun produit gros. Créez un produit ou lancez le seed catalogue."
      />
    </div>
  )
}
