import type { Metadata } from "next"
import { cookies } from "next/headers"
import { getTranslations } from "next-intl/server"
import { MessageCircle, Phone, Zap } from "lucide-react"
import { ShopRequestForm } from "@/components/gros/request-form"
import { getShopCatalog } from "@/lib/shop-catalog-server"
import { pickShopText } from "@/lib/amen-shop-catalog"
import { groupedCategoryOptions } from "@/lib/shop-category-tree"
import { grosPath } from "@/lib/gros-path"
import { GROS_SITE_URL } from "@/lib/amen-gros"
import { AMEN_EMAIL, AMEN_PHONE_DISPLAY, AMEN_PHONE_TEL, AMEN_WHATSAPP } from "@/lib/amen-contact"
import { buildWhatsAppMessage, buildWhatsAppUrl } from "@/lib/whatsapp-messages"
import { WhatsAppPageContext } from "@/components/contact/whatsapp-page-context"
import { getAmenShopCustomer } from "@/lib/amen-shop-customer"

export const dynamic = "force-dynamic"

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "gros.request" })
  return { title: t("metaTitle"), description: t("metaDescription") }
}

export default async function ShopRequestPage({
  searchParams,
}: {
  searchParams: Promise<{ categorie?: string; produit?: string; produitId?: string; id?: string }>
}) {
  const { categorie, produit, produitId, id: idParam } = await searchParams
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "gros" })

  const catalog = await getShopCatalog()
  const customer = await getAmenShopCustomer()
  const categories = groupedCategoryOptions(
    catalog.categories.map((category) => ({
      slug: category.slug,
      label: pickShopText(category.name, locale),
      parentSlug: category.parentSlug ?? null,
    })),
  )

  const productIdParam = (produitId || idParam || "").trim()
  const legacyProductParam = (produit || "").trim()

  const lockedProductRow = productIdParam
    ? catalog.products.find((item) => item.id === productIdParam)
    : legacyProductParam
      ? catalog.products.find((item) => item.id === legacyProductParam)
      : undefined

  const lockedProduct = lockedProductRow
    ? {
        id: lockedProductRow.id,
        name: pickShopText(lockedProductRow.name, locale),
        categorySlug: lockedProductRow.categorySlug,
        categoryLabel:
          pickShopText(
            catalog.categories.find((item) => item.slug === lockedProductRow.categorySlug)?.name ?? {
              fr: lockedProductRow.categorySlug,
              en: lockedProductRow.categorySlug,
              ar: lockedProductRow.categorySlug,
            },
            locale,
          ),
      }
    : undefined

  const preselected =
    categorie && catalog.categories.some((item) => item.slug === categorie) ? categorie : ""

  const lockedProductPageUrl = lockedProduct
    ? `${GROS_SITE_URL.replace(/\/$/, "")}${await grosPath(`/gros/produits/${lockedProduct.id}`)}`
    : undefined

  const wa = buildWhatsAppUrl(
    AMEN_WHATSAPP,
    buildWhatsAppMessage({
      site: "shop",
      locale,
      pathname: "/gros/demande",
      pageKind: "request",
      itemId: lockedProduct?.id,
      pageUrl: lockedProductPageUrl,
      subject: lockedProduct?.name,
      channel: "wholesale",
    }),
  )

  const steps = [1, 2, 3].map((n) => ({
    title: t(`request.aside${n}Title`),
    text: t(`request.aside${n}Text`),
  }))

  return (
    <main>
      {lockedProduct && lockedProductPageUrl ? (
        <WhatsAppPageContext
          itemId={lockedProduct.id}
          pageUrl={lockedProductPageUrl}
          subject={lockedProduct.name}
          site="shop"
          channel="wholesale"
        />
      ) : null}
      <section className="shop-hero on-dark px-4 pb-16 pt-16 text-white md:pb-20 md:pt-24">
        <div className="absolute inset-0 shop-mesh" aria-hidden />
        <div className="absolute inset-0 shop-grid-lines opacity-50" aria-hidden />
        <div className="relative mx-auto max-w-3xl">
          <p className="shop-eyebrow">{t("request.badge")}</p>
          <h1 className="mt-3 text-4xl md:text-6xl">
            {lockedProduct ? t("request.titleProduct") : t("request.title")}
          </h1>
          <p className="mt-6 text-base leading-8 text-white/65">
            {lockedProduct ? t("request.leadProduct") : t("request.lead")}
          </p>
        </div>
      </section>

      <section className="px-4 py-14 md:py-20">
        <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[1.55fr_0.85fr]">
          <ShopRequestForm
            categories={categories}
            defaultCategory={preselected}
            defaultProduct={lockedProduct ? "" : legacyProductParam}
            defaultProductId={lockedProduct?.id || ""}
            lockedProduct={lockedProduct}
            customerDefaults={
              customer
                ? { name: customer.name, email: customer.email, phone: customer.phone }
                : undefined
            }
          />

          <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start">
            <div className="shop-card p-7">
              <h2 className="text-lg">{t("request.asideTitle")}</h2>
              <ol className="mt-6 space-y-5">
                {steps.map((step, index) => (
                  <li key={step.title} className="flex gap-4">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[color:var(--bg-alt)] text-sm font-bold text-[color:var(--brand)]">
                      {index + 1}
                    </span>
                    <div>
                      <p className="font-semibold text-[color:var(--ink)]">{step.title}</p>
                      <p className="mt-1 text-sm leading-6 text-[color:var(--muted)]">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="shop-card p-7">
              <p className="inline-flex items-center gap-2 text-sm font-semibold text-[color:var(--brand)]">
                <Zap className="h-4 w-4" />
                {t("request.urgentTitle")}
              </p>
              <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">
                {t("request.urgentText")}
              </p>
              <div className="mt-5 space-y-3 border-t border-[color:var(--line)] pt-5">
                <a
                  href={`tel:${AMEN_PHONE_TEL}`}
                  className="flex items-center gap-3 font-semibold text-[color:var(--ink)] transition hover:text-[color:var(--brand)]"
                >
                  <Phone className="h-4 w-4 text-[color:var(--brand)]" />
                  {AMEN_PHONE_DISPLAY}
                </a>
                <a
                  href={wa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 text-sm text-[color:var(--muted)] transition hover:text-[color:var(--ink)]"
                >
                  <MessageCircle className="h-4 w-4 text-[color:var(--brand)]" />
                  WhatsApp
                </a>
                <a
                  href={`mailto:${AMEN_EMAIL}`}
                  className="block break-all text-sm text-[color:var(--muted)] transition hover:text-[color:var(--ink)]"
                >
                  {AMEN_EMAIL}
                </a>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </main>
  )
}
