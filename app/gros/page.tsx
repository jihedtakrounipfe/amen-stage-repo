import Link from "next/link"
import { cookies } from "next/headers"
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { ArrowRight, BadgeCheck, Clock3, ShieldCheck } from "lucide-react"
import { ShopCategoryCard } from "@/components/gros/category-card"
import { ShopFaq } from "@/components/gros/faq"
import { ShopProductCard } from "@/components/gros/product-card"
import { ShopHomeShowcase } from "@/components/gros/banner-slider"
import { ShopSection } from "@/components/gros/section"
import {
  featuredRetailProductsFrom,
  formatShopPrice,
  pickShopText,
  shopProductInternalPath,
} from "@/lib/amen-shop-catalog"
import { buildShopHomeShowcase, mergeShopHomeShowcase, pickShowcaseProducts, announcementsToShowcase } from "@/lib/amen-shop-announce"
import { listActiveShopAnnouncements } from "@/lib/amen-shop-announce-server"
import { grosPath } from "@/lib/gros-path"
import { getShopCatalog } from "@/lib/shop-catalog-server"
import { rootCategories } from "@/lib/shop-category-tree"

export const dynamic = "force-dynamic"

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Accueil",
    description:
      "Amen Shop — électronique, maison et sourcing international. Achat en détail ou en gros en Tunisie.",
    alternates: { canonical: "/" },
  }
}

export default async function ShopHomePage() {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "gros" })

  const catalog = await getShopCatalog()
  const requestHref = await grosPath("/gros/demande")
  const catalogHref = await grosPath("/gros/categories")
  const retailHref = await grosPath("/gros/detail")

  const featured = featuredRetailProductsFrom(catalog.categories, catalog.products)
  const moreRetail = catalog.products.filter(
    (product) => product.channel === "retail" && !featured.some((item) => item.id === product.id),
  )
  const retailProducts = await Promise.all(
    [...featured, ...moreRetail].slice(0, 6).map(async (product) => ({
        id: product.id,
        href: await grosPath(shopProductInternalPath(product.id)),
        image: product.image,
        name: pickShopText(product.name, locale),
        spec: pickShopText(product.spec, locale),
        price: formatShopPrice(product.priceTnd, locale),
      })),
  )
  const autoShowcase = buildShopHomeShowcase({
    products: pickShowcaseProducts(catalog.categories, catalog.products),
    productHref: shopProductInternalPath,
    contactHref: "/gros/contact",
  })
  const stored = announcementsToShowcase(await listActiveShopAnnouncements(), catalog.products)
  const showcase = mergeShopHomeShowcase(stored, autoShowcase)

  const wholesaleCategories = rootCategories(catalog.categories).slice(0, 3).map((category) => ({
    href: `${catalogHref}/${category.slug}`,
    icon: category.icon,
    name: pickShopText(category.name, locale),
    tagline: pickShopText(category.tagline, locale),
    items: category.items.slice(0, 3).map((item) => pickShopText(item, locale)),
    moq: pickShopText(category.moq, locale),
  }))

  const steps = [1, 2, 3].map((n) => ({
    title: t(`home.step${n}Title`),
    text: t(`home.step${n}Text`),
  }))

  const trust = [
    { icon: ShieldCheck, text: t("home.trust1") },
    { icon: Clock3, text: t("home.trust2") },
    { icon: BadgeCheck, text: t("home.trust3") },
  ]

  const faq = [1, 2, 4, 5].map((n) => ({
    q: t(`home.faq${n}Q`),
    a: t(`home.faq${n}A`),
  }))

  return (
    <main>
      <h1 className="sr-only">{t("home.title")}</h1>
      <ShopHomeShowcase slides={showcase.slides} tiles={showcase.tiles} />

      <section className="shop-trust-strip">
        <div className="shop-container">
          <ul className="shop-trust-row">
            {trust.map((item) => (
              <li key={item.text} className="shop-trust-item">
                <item.icon className="h-4 w-4 shrink-0 text-[color:var(--brand)]" aria-hidden />
                {item.text}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {retailProducts.length > 0 ? (
        <ShopSection
          eyebrow={t("home.productsBadge")}
          title={t("home.productsTitle")}
          lead={t("home.productsLead")}
          action={
            <Link href={retailHref} className="shop-section-link">
              {t("common.seeAll")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          }
        >
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {retailProducts.map((product) => (
              <ShopProductCard
                key={product.id}
                variant="retail"
                productId={product.id}
                href={product.href}
                image={product.image}
                name={product.name}
                spec={product.spec}
                moqLabel={t("common.moq")}
                moq={t("common.onRequest")}
                priceLabel={t("common.price")}
                price={product.price}
                currency={t("common.currency")}
                cta={t("common.viewDetails")}
                detailsCta={t("common.viewDetails")}
              />
            ))}
          </div>
        </ShopSection>
      ) : null}

      {wholesaleCategories.length > 0 ? (
        <ShopSection
          eyebrow={t("home.wholesaleBadge")}
          title={t("home.wholesaleTitle")}
          lead={t("home.wholesaleLead")}
          alt
          action={
            <Link href={catalogHref} className="shop-section-link">
              {t("home.wholesaleCta")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          }
        >
          <div className="grid gap-6 md:grid-cols-3">
            {wholesaleCategories.map((category) => (
              <ShopCategoryCard
                key={category.href}
                href={category.href}
                icon={category.icon}
                name={category.name}
                tagline={category.tagline}
                items={category.items}
                moqLabel={t("common.moq")}
                moq={category.moq}
              />
            ))}
          </div>
        </ShopSection>
      ) : null}

      <ShopSection eyebrow={t("home.processBadge")} title={t("home.processTitle")} lead={t("home.processLead")}>
        <ol className="shop-steps">
          {steps.map((step, index) => (
            <li key={step.title} className="shop-step">
              <span className="shop-step__num">{String(index + 1).padStart(2, "0")}</span>
              <h3 className="shop-step__title">{step.title}</h3>
              <p className="shop-step__text">{step.text}</p>
            </li>
          ))}
        </ol>
      </ShopSection>

      <section className="shop-section shop-section-alt">
        <div className="shop-container">
          <div className="shop-cta-panel on-dark">
            <div>
              <p className="shop-eyebrow-lite">Amen Shop</p>
              <h2 className="shop-heading mt-3">{t("home.offerSourcingTitle")}</h2>
              <p className="shop-lead">{t("home.offerSourcingText")}</p>
            </div>
            <Link href={requestHref} className="shop-btn-accent shrink-0">
              {t("home.ctaRequest")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <ShopSection eyebrow={t("home.faqBadge")} title={t("home.faqTitle")}>
        <div className="max-w-3xl">
          <ShopFaq items={faq} />
        </div>
      </ShopSection>
    </main>
  )
}
