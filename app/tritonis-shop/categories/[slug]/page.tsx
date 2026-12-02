import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { ArrowLeft } from "lucide-react"
import { TritonisShopCatalogFilters } from "@/components/tritonis-shop/catalog-filters"
import { TritonisShopPageHero } from "@/components/tritonis-shop/page-hero"
import {
  formatTritonisShopProductName,
  getTritonisShopCategory,
  listTritonisShopCategories,
  listTritonisShopProductsByCategory,
} from "@/lib/tritonis-shop-catalog"
import { getLocalizedText } from "@/lib/i18n"
import { tritonisShopPath } from "@/lib/tritonis-shop-path"
import { getTritonisShopSiteUrl } from "@/lib/tritonis-shop"
import { toTritonisShopPublicPath } from "@/lib/tritonis-shop-host"
import { expandedCounts } from "@/lib/shop-category-tree"
import { cookies } from "next/headers"
import type { Prisma } from "@prisma/client"

export const dynamic = "force-dynamic"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const category = await getTritonisShopCategory(slug)
  if (!category) return { title: "Catégorie" }

  const name = getLocalizedText(category.name as Prisma.JsonValue, locale) || slug
  const canonical = `${getTritonisShopSiteUrl()}${toTritonisShopPublicPath(`/tritonis-shop/categories/${slug}`, true)}`
  const description = `Produits ${name} — Tritonis Shop`

  return {
    title: name,
    description,
    alternates: { canonical },
    openGraph: { title: name, description, url: canonical },
  }
}

export default async function TritonisShopCategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const [category, products, categories] = await Promise.all([
    getTritonisShopCategory(slug),
    listTritonisShopProductsByCategory(slug),
    listTritonisShopCategories(),
  ])
  if (!category) notFound()

  const name = getLocalizedText(category.name as Prisma.JsonValue, locale) || slug
  const description = getLocalizedText(category.description as Prisma.JsonValue, locale)
  const categoriesHref = await tritonisShopPath("/tritonis-shop/categories")
  const parentHref = category.parent
    ? await tritonisShopPath(`/tritonis-shop/categories/${category.parent.slug}`)
    : categoriesHref

  const treeCounts = expandedCounts(
    categories,
    Object.fromEntries(categories.map((cat) => [cat.slug, cat._count.products])),
  )

  const filterProducts = await Promise.all(
    products.map(async (product) => ({
      ...product,
      href: await tritonisShopPath(`/tritonis-shop/produits/${product.id}`),
      displayName: formatTritonisShopProductName(product, locale),
    })),
  )

  const filterCategories = categories.map((cat) => ({
    slug: cat.slug,
    name: getLocalizedText(cat.name as Prisma.JsonValue, locale) || cat.slug,
    count: treeCounts[cat.slug] ?? cat._count.products,
    parentSlug: cat.parentSlug,
  }))

  return (
    <main>
      <TritonisShopPageHero
        eyebrow="Catégorie"
        title={name}
        lead={
          description ||
          `${filterProducts.length} produit${filterProducts.length > 1 ? "s" : ""} disponible${filterProducts.length > 1 ? "s" : ""}.`
        }
      />
      <section className="ts-section !pt-8">
        <div className="ts-container ts-container-wide">
          <Link
            href={parentHref}
            className="inline-flex items-center gap-2 text-sm font-medium text-[var(--ts-muted)] hover:text-[var(--ts-brand)]"
          >
            <ArrowLeft className="h-4 w-4" />
            {category.parent
              ? getLocalizedText(category.parent.name as Prisma.JsonValue, locale) || category.parent.slug
              : "Retour"}
          </Link>

          <div className="mt-10">
            <Suspense>
              <TritonisShopCatalogFilters
                products={filterProducts}
                categories={filterCategories}
                locale={locale}
                searchPlaceholder="Rechercher un produit…"
                lockedCategory={slug}
                allHref={await tritonisShopPath("/tritonis-shop/produits")}
              />
            </Suspense>
          </div>
        </div>
      </section>
    </main>
  )
}
