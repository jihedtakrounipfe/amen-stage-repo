import Link from "next/link"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { cookies } from "next/headers"
import { getTranslations } from "next-intl/server"
import { ArrowLeft } from "lucide-react"
import { getAmenCarsVehicle, listAmenCarsSimilar } from "@/lib/amen-cars-catalog"
import { getImageUrls } from "@/lib/vehicle-helpers"
import { getLocalizedText } from "@/lib/i18n"
import { isVehicleSold } from "@/lib/vehicle-status"
import { formatInteger } from "@/lib/money"
import { CARS_SITE_URL } from "@/lib/amen-cars"
import { CARS_BODY_TYPES, getCarsListingMeta } from "@/lib/amen-cars-meta"
import { formatCarsPostedAt, formatCarsPrice } from "@/lib/amen-cars-ui"
import { carsPath } from "@/lib/cars-path"
import { toCarsPublicPath } from "@/lib/cars-host"
import { CarsListingGallery } from "@/components/cars/listing-gallery"
import { CarsSellerContact } from "@/components/cars/seller-contact"
import { CarsInterestForm } from "@/components/cars/interest-form"
import { CarsVehicleCard } from "@/components/cars/vehicle-card"
import { WhatsAppPageContext } from "@/components/contact/whatsapp-page-context"
import { serializeJsonLd } from "@/lib/appsec-output"

export const dynamic = "force-dynamic"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const vehicle = await getAmenCarsVehicle(id)
  if (!vehicle) return { title: "Amen Cars" }
  const title = `${vehicle.brand} ${vehicle.model} ${vehicle.year}`
  const description =
    getLocalizedText(vehicle.description, "fr")?.slice(0, 160) ||
    `${title} d'occasion chez Amen Cars`
  const images = getImageUrls(vehicle.images)
  const canonical = `${CARS_SITE_URL}${toCarsPublicPath(`/cars/vehicules/${id}`, true)}`
  return {
    title: `${title} | Amen Cars`,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      images: images[0] ? [images[0]] : undefined,
      url: canonical,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: images[0] ? [images[0]] : undefined,
    },
  }
}

export default async function CarsVehiclePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "cars" })
  const vehicle = await getAmenCarsVehicle(id)
  if (!vehicle) notFound()

  const images = getImageUrls(vehicle.images)
  const sold = isVehicleSold(vehicle.status)
  const description = getLocalizedText(vehicle.description, locale)
  const listingMeta = getCarsListingMeta(vehicle.technicalInfo)
  const similar = await listAmenCarsSimilar(vehicle).catch(() => [])
  const title = `${vehicle.brand} ${vehicle.model} ${vehicle.year}`
  const priceLabel =
    vehicle.showPrices && vehicle.price > 0
      ? formatCarsPrice(vehicle.price, locale) || t("detail.onRequest")
      : t("detail.onRequest")

  const fuelKey = vehicle.fuelType?.toLowerCase()
  const fuelLabel =
    fuelKey === "essence" || fuelKey === "diesel" || fuelKey === "hybrid" || fuelKey === "electric"
      ? t(`fuel.${fuelKey}`)
      : vehicle.fuelType
  const bodyLabel = listingMeta.bodyType
    ? (CARS_BODY_TYPES as readonly string[]).includes(listingMeta.bodyType)
      ? t(`body.${listingMeta.bodyType}`)
      : listingMeta.bodyType
    : null

  const specs = [
    { label: t("detail.year"), value: String(vehicle.year) },
    vehicle.mileage != null
      ? {
          label: t("detail.mileage"),
          value: `${formatInteger({ value: vehicle.mileage, locale })} ${t("catalog.km")}`,
        }
      : null,
    fuelLabel ? { label: t("detail.fuel"), value: fuelLabel } : null,
    vehicle.transmission
      ? { label: t("detail.transmission"), value: vehicle.transmission }
      : null,
    vehicle.color ? { label: t("detail.color"), value: vehicle.color } : null,
    bodyLabel ? { label: t("detail.body"), value: bodyLabel } : null,
  ].filter(Boolean) as Array<{ label: string; value: string }>
  const catalogHref = await carsPath("/cars/vehicules")
  const pageUrl = `${CARS_SITE_URL}${toCarsPublicPath(`/cars/vehicules/${id}`, true)}`
  const vehicleSchema = {
    "@context": "https://schema.org",
    "@type": "Car",
    name: title,
    brand: { "@type": "Brand", name: vehicle.brand },
    model: vehicle.model,
    vehicleModelDate: String(vehicle.year),
    mileageFromOdometer:
      vehicle.mileage != null
        ? { "@type": "QuantitativeValue", value: vehicle.mileage, unitCode: "KMT" }
        : undefined,
    color: vehicle.color || undefined,
    fuelType: vehicle.fuelType || undefined,
    vehicleTransmission: vehicle.transmission || undefined,
    image: images.length ? images : undefined,
    description: description || undefined,
    offers: {
      "@type": "Offer",
      url: pageUrl,
      priceCurrency: "TND",
      price: vehicle.showPrices && vehicle.price > 0 ? vehicle.price : undefined,
      availability: sold
        ? "https://schema.org/SoldOut"
        : "https://schema.org/InStock",
      itemCondition: "https://schema.org/UsedCondition",
    },
  }

  return (
    <main className="min-h-screen bg-amen-bg px-4 pb-20 pt-28">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(vehicleSchema) }}
      />
      <WhatsAppPageContext itemId={id} pageUrl={pageUrl} subject={title} site="cars" />
      <div className="mx-auto max-w-6xl">
        <Link
          href={catalogHref}
          className="inline-flex h-10 items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-amen-text-soft transition hover:text-amen-text-dark"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t("detail.back")}
        </Link>

        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10">
          <div>
            <CarsListingGallery images={images} alt={title} soldLabel={sold ? t("catalog.sold") : undefined} />
            <div className="mt-8 flex flex-wrap items-start justify-between gap-4">
              <div>
                {sold ? (
                  <span className="mb-4 inline-flex bg-[#0A0A0A] px-5 py-2.5 text-sm font-semibold uppercase tracking-[0.24em] text-white">
                    {t("catalog.sold")}
                  </span>
                ) : null}
                <h1 className="font-serif text-3xl font-medium md:text-5xl">
                  {vehicle.brand} {vehicle.model}
                </h1>
                <p className="mt-3 text-[11px] uppercase tracking-[0.18em] text-amen-text-soft">
                  {vehicle.year}
                  <span className="mx-3 text-[#E31B23]">·</span>
                  {formatCarsPostedAt(vehicle.createdAt, locale)}
                </p>
              </div>
              <p className="cars-price lg:hidden">{priceLabel}</p>
            </div>

            {description ? (
              <p className="mt-8 max-w-2xl text-base font-light leading-8 text-amen-text-soft">
                {description}
              </p>
            ) : null}

            <h2 className="mt-12 text-[11px] font-semibold uppercase tracking-[0.22em] text-amen-text-soft">
              {t("detail.specs")}
            </h2>
            <dl className="mt-4 divide-y divide-amen-gray-dark border-y border-amen-gray-dark">
              {specs.map((spec) => (
                <div key={spec.label} className="flex items-baseline justify-between gap-4 py-3.5">
                  <dt className="text-[11px] uppercase tracking-[0.16em] text-amen-text-soft">{spec.label}</dt>
                  <dd className="font-serif text-lg">{spec.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-28 lg:self-start">
            <div className="hidden border border-amen-gray-dark bg-white p-5 dark:bg-[#111] lg:block">
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-amen-text-soft">
                {t("detail.price")}
              </p>
              <p className="cars-price mt-2">{priceLabel}</p>
            </div>
            <CarsSellerContact
              vehicleId={id}
              pageUrl={pageUrl}
              title={title}
              sold={sold}
              whatsappLabel={t("detail.whatsapp")}
              contactLabel={t("detail.contact")}
              soldHint={t("detail.soldHint")}
              locale={locale}
            />
            {!sold ? (
              <CarsInterestForm
                vehicleTitle={title}
                labels={{
                  title: t("detail.interestTitle"),
                  name: t("contact.name"),
                  phone: t("contact.phone"),
                  email: t("contact.email"),
                  message: t("contact.message"),
                  send: t("detail.interestSend"),
                  sending: t("contact.sending"),
                  success: t("contact.successDescription"),
                  error: t("contact.submitFailed"),
                  captcha: t("contact.captchaRequired"),
                }}
              />
            ) : null}
          </aside>
        </div>

        {similar.length ? (
          <section className="mt-20">
            <span className="cars-rule mb-6" />
            <h2 className="mb-10 font-serif text-3xl font-medium md:text-4xl">{t("detail.similar")}</h2>
            <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
              {similar.slice(0, 3).map((item) => (
                <CarsVehicleCard
                  key={item.id}
                  vehicle={item}
                  locale={locale}
                  kmLabel={t("catalog.km")}
                  soldLabel={t("catalog.sold")}
                  onRequestLabel={t("detail.onRequest")}
                  fuelLabel={fuelLabelFor(t, item.fuelType)}
                  variant="grid"
                />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  )
}

function fuelLabelFor(
  t: Awaited<ReturnType<typeof getTranslations>>,
  fuelType: string | null,
) {
  const key = fuelType?.toLowerCase()
  if (key === "essence" || key === "diesel" || key === "hybrid" || key === "electric") {
    return t(`fuel.${key}`)
  }
  return fuelType
}
