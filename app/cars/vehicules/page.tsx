import type { Metadata } from "next"
import { cookies } from "next/headers"
import { getTranslations } from "next-intl/server"
import { CarsMarketBoard, type CarsMarketSearch } from "@/components/cars/market-board"
import { carsPath } from "@/lib/cars-path"

export const dynamic = "force-dynamic"

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "cars.catalog" })
  return { title: t("metaTitle"), description: t("metaDescription") }
}

export default async function CarsCatalogPage({
  searchParams,
}: {
  searchParams: Promise<CarsMarketSearch>
}) {
  const params = await searchParams
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "cars.catalog" })
  const action = await carsPath("/cars/vehicules")

  return (
    <main className="min-h-screen bg-amen-bg pb-20 pt-24 md:pt-28">
      <div className="mx-auto max-w-6xl px-4">
        <span className="cars-rule mb-5" />
        <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-amen-text-soft">
          Showroom virtuel
        </p>
        <h1 className="mt-3 font-serif text-4xl font-medium text-amen-text-dark md:text-5xl">
          {t("title")}
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-amen-text-soft">{t("subtitle")}</p>
      </div>
      <div className="mt-8">
        <CarsMarketBoard searchParams={params} locale={locale} action={action} />
      </div>
    </main>
  )
}
