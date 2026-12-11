import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { cookies } from "next/headers"
import { getTranslations } from "next-intl/server"
import { ArrowLeft, ArrowRight } from "lucide-react"
import { ShopProductGallery } from "@/components/gros/product-gallery"
import { ShopProductReviews } from "@/components/gros/product-reviews"
import { ShopSimilarProductsCarousel } from "@/components/gros/similar-products-carousel"
import { ShopProductRetailActions } from "@/components/gros/product-retail-actions"
import {
  similarShopProductsFrom,
  formatShopMoq,
  formatShopPrice,
  pickShopText,
  shopProductInternalPath,
} from "@/lib/amen-shop-catalog"
import { grosPath } from "@/lib/gros-path"
import { GROS_SITE_URL } from "@/lib/amen-gros"
import { toGrosPublicPath } from "@/lib/gros-host"
import { getShopCatalog } from "@/lib/shop-catalog-server"
import {
  getShopProductImages,
  getShopProductReviews,
  getShopProductRatingSummary,
} from "@/lib/shop-product-media"
import { WhatsAppPageContext } from "@/components/contact/whatsapp-page-context"
import { serializeJsonLd } from "@/lib/appsec-output"

export const dynamic = "force-dynamic"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const product = (await getShopCatalog()).products.find((item) => item.id === id)
  if (!product) return { title: "Produit" }
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const name = pickShopText(product.name, locale)
  const description = pickShopText(product.description, locale)
  const publicPath = toGrosPublicPath(shopProductInternalPath(id), true)
  const canonical = `${GROS_SITE_URL.replace(/\/$/, "")}${publicPath}`
  const image = product.image || product.images?.[0]

  return {
    title: name,
    description: description?.slice(0, 160) || undefined,
    alternates: { canonical },
    openGraph: {
      type: "website",
      title: name,
      description: description?.slice(0, 160) || undefined,
      url: canonical,
      images: image ? [{ url: image, alt: name }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: name,
      description: description?.slice(0, 160) || undefined,
      images: image ? [image] : undefined,
    },
  }
}

export default async function ShopProductPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const catalog = await getShopCatalog()
  const product = catalog.products.find((item) => item.id === id)
  if (!product) notFound()

  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "gros" })
  const category = catalog.categories.find((item) => item.slug === product.categorySlug)
  const isRetail = product.channel === "retail"

  const retailListHref = await grosPath("/gros/detail")
  const catalogHref = await grosPath("/gros/categories")
  const requestHref = await grosPath("/gros/demande")

  const name = pickShopText(product.name, locale)
  const description = pickShopText(product.description, locale)
  const price = formatShopPrice(product.priceTnd, locale)
  const moq = formatShopMoq(product.moq, locale)
  const currency = t("common.currency")
  const priceLabel = isRetail ? t("common.price") : t("common.unitPrice")

  const wholesaleProductHref = `${requestHref}?produitId=${encodeURIComponent(product.id)}`

  const [galleryImages, reviewRows, ratingSummary] = await Promise.all([
    getShopProductImages(product.id),
    getShopProductReviews(product.id),
    getShopProductRatingSummary(product.id),
  ])

  const related = await Promise.all(
    similarShopProductsFrom(catalog.products, product.id).map(async (item) => ({
      id: item.id,
      href: await grosPath(shopProductInternalPath(item.id)),
      image: item.image,
      name: pickShopText(item.name, locale),
      spec: pickShopText(item.spec, locale),
      moq: formatShopMoq(item.moq, locale),
      price: formatShopPrice(item.priceTnd, locale),
    })),
  )

  const productPublicPath = await grosPath(`/gros/produits/${id}`)
  const pageUrl = `${GROS_SITE_URL.replace(/\/$/, "")}${productPublicPath}`
  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    description: description || undefined,
    image: galleryImages.length ? galleryImages : product.images,
    sku: product.id,
    brand: { "@type": "Brand", name: "Amen Shop" },
    offers: {
      "@type": "Offer",
      url: pageUrl,
      priceCurrency: "TND",
      price: product.priceTnd,
      availability: "https://schema.org/InStock",
    },
  }

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(productSchema) }}
      />
      <WhatsAppPageContext
        itemId={product.id}
        pageUrl={pageUrl}
        subject={name}
        site="shop"
        channel={isRetail ? "retail" : "wholesale"}
      />
      <section className="shop-section !pt-8 md:!pt-10">
        <div className="shop-container">
          <Link
            href={isRetail ? retailListHref : catalogHref}
            className="inline-flex items-center gap-2 text-sm text-[color:var(--muted)] hover:text-[color:var(--ink)]"
          >
            <ArrowLeft className="h-4 w-4" />
            {isRetail ? t("product.backProducts") : t("product.backCatalog")}
          </Link>

          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-start lg:gap-10">
            <ShopProductGallery images={galleryImages} name={name} />

            <div>
              {category ? (
                <p className="text-sm font-medium text-[color:var(--brand)]">
                  {pickShopText(category.name, locale)}
                </p>
              ) : null}
              <h1 className="shop-heading mt-1">{name}</h1>
              <p className="mt-2 font-mono text-xs text-[color:var(--muted)]">
                {t("product.ref")}: {product.id}
              </p>

              <div className="mt-4 max-w-prose">
                <p className="text-sm leading-relaxed text-[color:var(--muted)]">{description}</p>
              </div>

              <div className="shop-card mt-5 p-4 md:p-5">
                <h2 className="text-sm font-semibold text-[color:var(--ink)]">{t("product.techSpecTitle")}</h2>
                <dl className="mt-3 space-y-3 text-sm">
                  {product.specs.map((row) => (
                    <div
                      key={`${pickShopText(row.label, locale)}-${pickShopText(row.value, locale)}`}
                      className="flex justify-between gap-4 border-b border-[color:var(--line)] pb-3 last:border-0 last:pb-0"
                    >
                      <dt className="text-[color:var(--muted)]">{pickShopText(row.label, locale)}</dt>
                      <dd className="font-medium text-[color:var(--ink)] text-right">{pickShopText(row.value, locale)}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="mt-5">
                <p className="text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]">
                  {priceLabel}
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-bold tracking-tight text-[color:var(--ink)]">{price}</span>
                  <span className="text-sm text-[color:var(--muted)]">{currency}</span>
                </div>
                <p className="mt-1 text-xs text-[color:var(--muted)]">
                  {isRetail ? t("product.priceNoteRetail") : t("product.priceNote")}
                </p>
              </div>

              {isRetail ? (
                <ShopProductRetailActions productId={product.id} />
              ) : (
                <>
                  <div className="mt-6 shop-card px-4 py-3">
                    <p className="text-xs font-medium uppercase tracking-wider text-[color:var(--muted)]">
                      {t("common.moq")}
                    </p>
                    <p className="mt-1 text-lg font-semibold text-[color:var(--ink)]">{moq}</p>
                  </div>

                  <div className="mt-8">
                    <Link href={wholesaleProductHref} className="shop-btn-accent">
                      {t("product.ctaWholesale")}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>

          {related.length ? (
            <ShopSimilarProductsCarousel
              title={t("product.relatedTitle")}
              items={related}
              priceLabel={priceLabel}
              currency={currency}
            />
          ) : null}

          <ShopProductReviews
            productId={product.id}
            average={ratingSummary.average}
            count={ratingSummary.count}
            reviews={reviewRows.map((row) => ({
              id: row.id,
              author: row.author,
              rating: row.rating,
              text: row.text,
              createdAt: row.createdAt.toISOString(),
            }))}
          />
        </div>
      </section>
    </main>
  )
}
