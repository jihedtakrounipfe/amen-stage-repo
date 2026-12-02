import { Plus } from "lucide-react"
import { listAdminShopCategories, listAdminShopProducts } from "@/app/actions/amen-shop-admin"
import { AdminShopProductList } from "../../_components/AdminShopProductList"
import { AdminShopProductFilters } from "../../_components/AdminShopProductFilters"
import { AdminPageHeader, AdminPrimaryButton } from "../../_components/admin-shop-ui"
import { shopJsonFr, shopAdminCategoryOptions } from "../../_components/shop-admin-utils"
import {
  parseShopNumber,
  parseShopSort,
  shopPriceBoundsFrom,
  sortShopProducts,
  type ShopProduct,
  type ShopProductSort,
} from "@/lib/amen-shop-catalog"
import { expandCategorySlugs } from "@/lib/shop-category-tree"
import { getShopCatalog } from "@/lib/shop-catalog-server"

export const dynamic = "force-dynamic"

const BASE_PATH = "/admin/gros/detail/produits"

export default async function AdminShopRetailProductsPage({
  searchParams,
}: {
  searchParams: Promise<{
    categorie?: string
    min?: string
    max?: string
    statut?: string
    tri?: string
  }>
}) {
  const { categorie, min, max, statut, tri } = await searchParams
  const minPrice = parseShopNumber(min)
  const maxPrice = parseShopNumber(max)
  const sort: ShopProductSort = tri === "moq-asc" ? "featured" : parseShopSort(tri)

  const [allProducts, categories, catalog] = await Promise.all([
    listAdminShopProducts("retail"),
    listAdminShopCategories(),
    getShopCatalog(),
  ])

  const bounds = shopPriceBoundsFrom(catalog.products, "retail")
  const categoryOptions = shopAdminCategoryOptions(categories)

  let products = allProducts

  if (categorie) {
    const slugs = expandCategorySlugs(categories, categorie)
    products = products.filter((product) => slugs.includes(product.categorySlug))
  }
  if (statut === "active") {
    products = products.filter((product) => product.isActive)
  } else if (statut === "hidden") {
    products = products.filter((product) => !product.isActive)
  }
  if (minPrice != null) {
    products = products.filter((product) => product.priceTnd >= minPrice)
  }
  if (maxPrice != null) {
    products = products.filter((product) => product.priceTnd <= maxPrice)
  }

  const sortRank = sortShopProducts(
    products.map((product) => adminRowToShopProduct(product)),
    sort,
    "fr",
  ).map((product) => product.id)
  const rankById = new Map(sortRank.map((id, index) => [id, index]))
  products = [...products].sort((a, b) => (rankById.get(a.id) ?? 0) - (rankById.get(b.id) ?? 0))

  return (
    <div className="space-y-6">
      <AdminPageHeader
        section="Vente au détail"
        title="Produits détail"
        description={`${products.length} produit(s) affiché(s) sur ${allProducts.length} au total.`}
        action={
          <AdminPrimaryButton href={`${BASE_PATH}/new`}>
            <Plus className="h-4 w-4" />
            Nouveau produit
          </AdminPrimaryButton>
        }
      />

      <AdminShopProductFilters
        basePath={BASE_PATH}
        categories={categoryOptions}
        bounds={bounds}
        hideMoqSort
        values={{
          categorie: categorie || "",
          min: minPrice != null ? String(minPrice) : "",
          max: maxPrice != null ? String(maxPrice) : "",
          statut: statut || "",
          tri: sort,
        }}
      />

      <AdminShopProductList
        products={products.map((product) => ({
          id: product.id,
          name: shopJsonFr(product.name),
          categoryLabel: shopJsonFr(product.category.name),
          moq: product.moq,
          priceTnd: product.priceTnd,
          isActive: product.isActive,
        }))}
        basePath={BASE_PATH}
        channelLabel="Vente au détail"
        emptyMessage="Aucun produit détail correspondant aux filtres."
      />
    </div>
  )
}

type AdminShopProductRow = Awaited<ReturnType<typeof listAdminShopProducts>>[number]

function adminRowToShopProduct(product: AdminShopProductRow): ShopProduct {
  return {
    id: product.id,
    categorySlug: product.categorySlug,
    channel: product.channel === "wholesale" ? "wholesale" : "retail",
    name: product.name as ShopProduct["name"],
    description: product.description as ShopProduct["description"],
    spec: product.spec as ShopProduct["spec"],
    specs: [],
    moq: product.moq,
    priceTnd: product.priceTnd,
    image: "",
    images: [],
    sortOrder: product.sortOrder,
    createdAt: product.createdAt.toISOString(),
  }
}
