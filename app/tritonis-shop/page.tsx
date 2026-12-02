import Link from "next/link"
import type { Metadata } from "next"
import {
  ArrowRight,
  BadgeCheck,
  ShieldCheck,
  Truck,
} from "lucide-react"
import { TritonisShopCategoryCard } from "@/components/tritonis-shop/category-card"
import { TritonisShopFaq } from "@/components/tritonis-shop/faq"
import {
  TritonisShopPromoDeals,
  type TritonisShopPromoSlide,
} from "@/components/tritonis-shop/promo-deals"
import { TritonisShopProductCard } from "@/components/tritonis-shop/product-card"
import { TritonisShopSection } from "@/components/tritonis-shop/section"
import {
  formatTritonisShopPrice,
  formatTritonisShopProductName,
  listTritonisShopCategories,
  listTritonisShopProducts,
  tritonisShopProductImageUrl,
  type TritonisShopProductRow,
} from "@/lib/tritonis-shop-catalog"
import { listActiveTritonisShopAnnouncements } from "@/lib/tritonis-shop-announce-server"
import { announcementsToPromoSlides, TRITONIS_PROMO_TONES, TRITONIS_PROMO_TONE_COLORS } from "@/lib/tritonis-shop-promo"
import { getLocalizedText } from "@/lib/i18n"
import { tritonisShopPath } from "@/lib/tritonis-shop-path"
import { expandedCounts, rootCategories } from "@/lib/shop-category-tree"
import { cookies } from "next/headers"
import type { Prisma } from "@prisma/client"
import { TRITONIS_SHOP_NAME } from "@/lib/tritonis-shop"

export const metadata: Metadata = {
  title: "Accueil",
  description: `${TRITONIS_SHOP_NAME} — boutique en ligne. Électronique, maison et lifestyle, livraison et suivi de colis.`,
  alternates: { canonical: "/" },
}

function dealCeiling(prices: number[]) {
  const sorted = [...prices].sort((a, b) => a - b)
  for (const cap of [50, 75, 100, 150]) {
    if (sorted.filter((price) => price <= cap).length >= 3) return cap
  }
  return Math.ceil((sorted[2] ?? sorted.at(-1) ?? 50) / 25) * 25
}

function promoVisuals(
  items: Array<Pick<TritonisShopProductRow, "id" | "name" | "imageUrl" | "images">>,
  locale: string,
) {
  return items.slice(0, 4).map((product) => ({
    id: product.id,
    name: formatTritonisShopProductName(product, locale),
    image: tritonisShopProductImageUrl(product) || "",
  }))
}

export const dynamic = "force-dynamic"

export default async function TritonisShopHomePage() {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const [categories, products, announcements] = await Promise.all([
    listTritonisShopCategories().catch(() => []),
    listTritonisShopProducts().catch(() => []),
    listActiveTritonisShopAnnouncements().catch(() => []),
  ])

  const catalogHref = await tritonisShopPath("/tritonis-shop/produits")
  const categoriesHref = await tritonisShopPath("/tritonis-shop/categories")
  const contactHref = await tritonisShopPath("/tritonis-shop/contact")

  const featured = products.slice(0, 8)
  const productHrefs = Object.fromEntries(
    await Promise.all(
      featured.map(async (p) => [p.id, await tritonisShopPath(`/tritonis-shop/produits/${p.id}`)]),
    ),
  )

  let promoSlides = announcementsToPromoSlides(announcements, products, locale)

  // Fallback auto si aucune slide admin
  if (!promoSlides.length && products.length) {
    const currency = products[0].currency || "CAD"
    const cap = dealCeiling(products.map((product) => product.price))
    const deals = [...products].sort((a, b) => a.price - b.price).filter((product) => product.price <= cap)
    const auto: TritonisShopPromoSlide[] = []
    if (deals.length >= 2) {
      auto.push({
        id: "deals",
        tone: "lavender",
        color: TRITONIS_PROMO_TONE_COLORS.lavender,
        title: "Offres du moment",
        deal: `Moins de ${formatTritonisShopPrice(cap, currency, locale)}`,
        href: catalogHref,
        products: promoVisuals(deals, locale),
      })
    }
    for (const cat of categories) {
      const items = cat.products ?? []
      if (items.length < 2) continue
      const min = Math.min(...items.map((product) => product.price))
      const toneName = TRITONIS_PROMO_TONES[auto.length % TRITONIS_PROMO_TONES.length]
      auto.push({
        id: cat.slug,
        tone: toneName,
        color: TRITONIS_PROMO_TONE_COLORS[toneName],
        title: getLocalizedText(cat.name as Prisma.JsonValue, locale) || cat.slug,
        deal: `À partir de ${formatTritonisShopPrice(min, items[0].currency || currency, locale)}`,
        href: await tritonisShopPath(`/tritonis-shop/categories/${cat.slug}`),
        products: promoVisuals(items, locale),
      })
    }
    auto.push({
      id: "annonce",
      tone: "sky",
      color: TRITONIS_PROMO_TONE_COLORS.sky,
      title: "Livraison internationale",
      deal: "Suivi inclus à chaque commande",
      href: catalogHref,
      products: promoVisuals(products, locale),
    })
    promoSlides = auto
  }

  const treeCounts = expandedCounts(
    categories,
    Object.fromEntries(categories.map((cat) => [cat.slug, cat._count.products])),
  )
  const categoryCards = await Promise.all(
    rootCategories(categories).slice(0, 6).map(async (cat) => ({
      href: await tritonisShopPath(`/tritonis-shop/categories/${cat.slug}`),
      slug: cat.slug,
      name: getLocalizedText(cat.name as Prisma.JsonValue, locale) || cat.slug,
      description: getLocalizedText(cat.description as Prisma.JsonValue, locale),
      productCount: treeCounts[cat.slug] ?? cat._count.products,
    })),
  )

  const faq = [
    { q: "Comment commander ?", a: "Ajoutez les articles au panier sans compte. Pour valider la commande, connectez-vous ou créez un compte — le panier est conservé." },
    { q: "Livraison ?", a: "Livraison au Canada (offerte dès 150 $ CAD) et à l’international. Un numéro de suivi TRK est créé à chaque commande." },
    { q: "Paiement ?", a: "Paiement sécurisé. Les instructions vous sont envoyées après confirmation de la commande." },
    { q: "Suivi de colis ?", a: "Retrouvez le suivi dans Mon compte ou via la page Suivi avec le numéro reçu après commande." },
  ]

  return (
    <main>
      <h1 className="sr-only">Tritonis Shop — boutique en ligne</h1>
      <TritonisShopPromoDeals slides={promoSlides} />

      <section className="ts-trust-strip px-4 py-4">
        <div className="ts-container flex flex-wrap items-center justify-center gap-x-10 gap-y-2">
          {[
            { icon: Truck, text: "Livraison internationale" },
            { icon: ShieldCheck, text: "Paiement sécurisé" },
            { icon: BadgeCheck, text: "Suivi de colis" },
          ].map((item) => (
            <div key={item.text} className="ts-trust-item">
              <item.icon className="h-4 w-4 shrink-0 text-[var(--ts-brand)]" />
              {item.text}
            </div>
          ))}
        </div>
      </section>

      {featured.length ? (
        <TritonisShopSection
          eyebrow="Best sellers"
          title="Les produits qui partent vite"
          lead="Ajoutez au panier et commandez en ligne."
          action={
            <Link href={catalogHref} className="ts-btn-outline shrink-0">
              Toute la boutique
              <ArrowRight className="h-4 w-4" />
            </Link>
          }
        >
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.slice(0, 4).map((product) => (
              <TritonisShopProductCard
                key={product.id}
                product={product}
                locale={locale}
                href={productHrefs[product.id]}
                buyLabel="Acheter"
              />
            ))}
          </div>
        </TritonisShopSection>
      ) : null}

      {categoryCards.length ? (
        <TritonisShopSection
          eyebrow="Catégories"
          title="Trouvez ce qu’il vous faut"
          lead="Parcourez les rayons et trouvez vos produits."
          alt
          action={
            <Link href={categoriesHref} className="text-sm font-semibold text-[var(--ts-brand)] hover:underline">
              Toutes les catégories
            </Link>
          }
        >
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {categoryCards.map((cat) => <TritonisShopCategoryCard key={cat.slug} {...cat} />)}
          </div>
        </TritonisShopSection>
      ) : null}

      <section className="ts-section">
        <div className="ts-container">
          <div className="ts-promo-panel grid gap-8 md:grid-cols-[1.2fr_0.8fr] md:items-center">
            <div>
              <p className="ts-eyebrow-lite text-white/70">Livraison & suivi</p>
              <h2 className="mt-4 font-serif text-3xl font-semibold md:text-4xl">
                Un colis, un numéro de suivi
              </h2>
              <p className="mt-4 text-base leading-relaxed text-white/75">
                Créez un compte, enregistrez vos adresses et suivez chaque commande jusqu’à chez vous.
              </p>
              <Link href={catalogHref} className="ts-btn-accent mt-8 inline-flex">
                Faire ses achats
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/5 p-6 backdrop-blur-sm">
              <p className="text-sm font-semibold uppercase tracking-wider text-white/60">Comment ça marche</p>
              <ol className="mt-4 space-y-2 text-sm text-white/85">
                <li>1. Ajoutez vos articles au panier</li>
                <li>2. Connectez-vous pour valider</li>
                <li>3. Paiement sécurisé</li>
                <li>4. Suivez votre colis</li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      {featured.length > 4 ? (
        <TritonisShopSection
          title="Plus à découvrir"
          lead="Nouveautés et articles tendance du catalogue."
        >
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.slice(4, 8).map((product) => (
              <TritonisShopProductCard
                key={product.id}
                product={product}
                locale={locale}
                href={productHrefs[product.id]}
              />
            ))}
          </div>
        </TritonisShopSection>
      ) : null}

      <TritonisShopSection eyebrow="FAQ" title="Avant d’acheter" alt>
        <TritonisShopFaq items={faq} />
      </TritonisShopSection>

      <section className="ts-section ts-section-dark text-white">
        <div className="ts-container text-center">
          <h2 className="font-serif text-3xl font-semibold md:text-4xl">Prêt à passer commande ?</h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-white/70">
            Parcourez la boutique, créez un compte et commandez.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={catalogHref} className="ts-btn-accent">Acheter maintenant</Link>
            <Link href={contactHref} className="ts-btn-ghost">Nous contacter</Link>
          </div>
        </div>
      </section>
    </main>
  )
}
