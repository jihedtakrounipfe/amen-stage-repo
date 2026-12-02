import { TritonisShopCategoryCard } from "@/components/tritonis-shop/category-card"
import { TritonisShopPageHero } from "@/components/tritonis-shop/page-hero"
import { listTritonisShopCategories } from "@/lib/tritonis-shop-catalog"
import { getLocalizedText } from "@/lib/i18n"
import { tritonisShopPath } from "@/lib/tritonis-shop-path"
import { expandedCounts, rootCategories } from "@/lib/shop-category-tree"
import { cookies } from "next/headers"
import type { Prisma } from "@prisma/client"
import type { Metadata } from "next"
import { TRITONIS_SHOP_NAME } from "@/lib/tritonis-shop"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Catégories",
  description: `Parcourir les catégories ${TRITONIS_SHOP_NAME}.`,
  alternates: { canonical: "/categories" },
}

export default async function TritonisShopCategoriesPage() {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const categories = await listTritonisShopCategories()
  const treeCounts = expandedCounts(
    categories,
    Object.fromEntries(categories.map((cat) => [cat.slug, cat._count.products])),
  )

  const cards = await Promise.all(
    rootCategories(categories).map(async (cat) => ({
      href: await tritonisShopPath(`/tritonis-shop/categories/${cat.slug}`),
      slug: cat.slug,
      name: getLocalizedText(cat.name as Prisma.JsonValue, locale) || cat.slug,
      description: getLocalizedText(cat.description as Prisma.JsonValue, locale),
      productCount: treeCounts[cat.slug] ?? cat._count.products,
    })),
  )

  const names = cards.map((cat) => cat.name).filter(Boolean)
  const lead =
    names.length > 1
      ? `${names.slice(0, -1).join(", ")} et ${names.at(-1)} — trouvez ce qu’il vous faut.`
      : names[0]
        ? `${names[0]} — parcourez les produits.`
        : "Les rayons s’affichent dès qu’une catégorie est active."

  return (
    <main>
      <TritonisShopPageHero eyebrow="Univers produits" title="Catégories" lead={lead} />
      <section className="ts-section !pt-10">
        <div className="ts-container">
          {cards.length ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {cards.map((cat) => (
                <TritonisShopCategoryCard key={cat.slug} {...cat} />
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-[var(--ts-line)] p-10 text-center text-[var(--ts-ink-soft)]">
              Catégories en cours de configuration.
            </p>
          )}
        </div>
      </section>
    </main>
  )
}
