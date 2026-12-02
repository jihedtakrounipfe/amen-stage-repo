import { Suspense } from "react"
import {
  formatTritonisShopProductName,
  listTritonisShopCategories,
  listTritonisShopProducts,
} from "@/lib/tritonis-shop-catalog"
import { getLocalizedText } from "@/lib/i18n"
import { TritonisShopCatalogFilters } from "@/components/tritonis-shop/catalog-filters"
import { TritonisShopPageHero } from "@/components/tritonis-shop/page-hero"
import { tritonisShopPath } from "@/lib/tritonis-shop-path"
import { expandedCounts } from "@/lib/shop-category-tree"
import { cookies } from "next/headers"
import type { Prisma } from "@prisma/client"
import type { Metadata } from "next"
import { TRITONIS_SHOP_NAME } from "@/lib/tritonis-shop"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Produits",
  description: `Catalogue ${TRITONIS_SHOP_NAME} — électronique, maison et lifestyle.`,
  alternates: { canonical: "/produits" },
}

export default async function TritonisShopCatalogPage() {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const [products, categories] = await Promise.all([
    listTritonisShopProducts(),
    listTritonisShopCategories(),
  ])

  const filterProducts = await Promise.all(
    products.map(async (product) => ({
      ...product,
      href: await tritonisShopPath(`/tritonis-shop/produits/${product.id}`),
      displayName: formatTritonisShopProductName(product, locale),
    })),
  )

  const treeCounts = expandedCounts(
    categories,
    Object.fromEntries(categories.map((cat) => [cat.slug, cat._count.products])),
  )

  const filterCategories = await Promise.all(
    categories.map(async (cat) => ({
      slug: cat.slug,
      name: getLocalizedText(cat.name as Prisma.JsonValue, locale) || cat.slug,
      count: treeCounts[cat.slug] ?? cat._count.products,
      href: await tritonisShopPath(`/tritonis-shop/categories/${cat.slug}`),
      parentSlug: cat.parentSlug,
    })),
  )

  return (
    <main>
      <TritonisShopPageHero
        eyebrow="Boutique"
        title="Tout le catalogue"
        lead={`${products.length} produit${products.length > 1 ? "s" : ""} en ligne, prêts à commander.`}
      />
      <section className="ts-section !pt-10">
        <div className="ts-container ts-container-wide">
          <Suspense>
            <TritonisShopCatalogFilters
              products={filterProducts}
              categories={filterCategories}
              locale={locale}
              searchPlaceholder="Rechercher un produit…"
            />
          </Suspense>
        </div>
      </section>
    </main>
  )
}
