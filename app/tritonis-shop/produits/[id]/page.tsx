import Link from "next/link"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { ArrowLeft } from "lucide-react"
import {
  formatTritonisShopProductName,
  getTritonisShopProduct,
  listTritonisShopProducts,
} from "@/lib/tritonis-shop-catalog"
import { TritonisShopProductBuyPanel } from "@/components/tritonis-shop/product-buy-panel"
import { TritonisShopProductCard } from "@/components/tritonis-shop/product-card"
import { TritonisShopProductGallery } from "@/components/tritonis-shop/product-gallery"
import { TritonisShopSection } from "@/components/tritonis-shop/section"
import { parseTritonisShopSpecs } from "@/lib/tritonis-shop-filters"
import { getLocalizedText } from "@/lib/i18n"
import { tritonisShopPath } from "@/lib/tritonis-shop-path"
import { getTritonisShopSiteUrl, TRITONIS_SHOP_NAME } from "@/lib/tritonis-shop"
import { toTritonisShopPublicPath } from "@/lib/tritonis-shop-host"
import { cookies } from "next/headers"
import { prisma } from "@/lib/prisma"
import { getCustomerSession } from "@/lib/tritonis-shop-customer"
import type { Prisma } from "@prisma/client"
import { serializeJsonLd } from "@/lib/appsec-output"

export const dynamic = "force-dynamic"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const product = await getTritonisShopProduct(id)
  if (!product || !product.isActive) return { title: "Produit" }

  const name = formatTritonisShopProductName(product, locale)
  const rawDescription = getLocalizedText(product.description as Prisma.JsonValue, locale)
  const description =
    (rawDescription && rawDescription.slice(0, 160)) ||
    `${name} — disponible sur ${TRITONIS_SHOP_NAME}`
  const image = product.images?.[0] || product.imageUrl || undefined
  const canonical = `${getTritonisShopSiteUrl()}${toTritonisShopPublicPath(`/tritonis-shop/produits/${id}`, true)}`

  return {
    title: name,
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      title: name,
      description,
      url: canonical,
      images: image ? [{ url: image, alt: name }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: name,
      description,
      images: image ? [image] : undefined,
    },
  }
}

export default async function TritonisShopProductPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const product = await getTritonisShopProduct(id)
  if (!product || !product.isActive) notFound()

  const name = formatTritonisShopProductName(product, locale)
  const description = getLocalizedText(product.description as Prisma.JsonValue, locale)
  const gallery = product.images?.length
    ? product.images
    : product.imageUrl
      ? [product.imageUrl]
      : []
  const catalogHref = await tritonisShopPath("/tritonis-shop/produits")
  const cartHref = await tritonisShopPath("/tritonis-shop/panier")
  const loginHref = await tritonisShopPath("/tritonis-shop/compte/connexion")
  const session = await getCustomerSession()
  const inWishlist = session
    ? Boolean(
        await prisma.tritonisShopWishlistItem.findUnique({
          where: { customerId_productId: { customerId: session.id, productId: product.id } },
        }),
      )
    : false

  const similar = (await listTritonisShopProducts())
    .filter((p) => p.categorySlug === product.categorySlug && p.id !== product.id)
    .slice(0, 4)

  const similarHrefs = Object.fromEntries(
    await Promise.all(
      similar.map(async (p) => [p.id, await tritonisShopPath(`/tritonis-shop/produits/${p.id}`)]),
    ),
  )
  const specs = parseTritonisShopSpecs(product.specs)
  const productUrl = `${getTritonisShopSiteUrl()}${toTritonisShopPublicPath(`/tritonis-shop/produits/${product.id}`, true)}`
  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    description: description || undefined,
    image: gallery.length ? gallery : undefined,
    sku: product.id,
    brand: { "@type": "Brand", name: TRITONIS_SHOP_NAME },
    offers: {
      "@type": "Offer",
      url: productUrl,
      priceCurrency: product.currency || "CAD",
      price: product.price,
      availability:
        product.stockQty > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
    },
  }

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(productSchema) }}
      />
      <section className="ts-section !pt-8 md:!pt-10">
        <div className="ts-container">
          <Link
            href={catalogHref}
            className="inline-flex items-center gap-2 text-sm font-medium text-[var(--ts-muted)] hover:text-[var(--ts-brand)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour à la boutique
          </Link>

          <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-start lg:gap-12">
            <TritonisShopProductGallery images={gallery} name={name} />

            <div className="lg:sticky lg:top-[5.5rem]">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--ts-brand)]">
                {product.categorySlug.replace(/-/g, " ")}
              </p>
              <h1 className="ts-heading-sm mt-3">{name}</h1>
              {description ? (
                <p className="mt-5 text-base leading-relaxed text-[var(--ts-ink-soft)]">{description}</p>
              ) : null}

              {specs.length ? (
                <dl className="ts-product-specs">
                  {specs.map((spec) => (
                    <div key={`${spec.label}-${spec.value}`} className="ts-product-specs__row">
                      <dt>{spec.label}</dt>
                      <dd>{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}

              <div className="mt-8">
                <TritonisShopProductBuyPanel
                  price={product.price}
                  productId={product.id}
                  stockQty={product.stockQty ?? 25}
                  cartHref={cartHref}
                  loginHref={loginHref}
                  inWishlist={inWishlist}
                  loggedIn={Boolean(session)}
                  currency={product.currency}
                  locale={locale}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {similar.length ? (
        <TritonisShopSection
          eyebrow="Vous aimerez aussi"
          title="Produits similaires"
          lead="Dans la même catégorie."
          alt
        >
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {similar.map((item) => (
              <TritonisShopProductCard
                key={item.id}
                product={item}
                locale={locale}
                href={similarHrefs[item.id]}
                buyLabel="Acheter"
              />
            ))}
          </div>
        </TritonisShopSection>
      ) : null}
    </main>
  )
}
