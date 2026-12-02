import type { Metadata } from "next"
import Link from "next/link"
import { cookies } from "next/headers"
import { getTranslations } from "next-intl/server"
import { listAmenCarsBrandCounts } from "@/lib/amen-cars-catalog"
import { CARS_POPULAR_BRANDS } from "@/lib/amen-cars-meta"
import { carsPath } from "@/lib/cars-path"

export const dynamic = "force-dynamic"

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "cars.brandsPage" })
  return { title: t("metaTitle"), description: t("metaDescription") }
}

export default async function CarsBrandsPage() {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "cars" })
  const counts = await listAmenCarsBrandCounts().catch(() => [])
  const countMap = Object.fromEntries(counts.map((row) => [row.brand, row.count]))
  const names = [...new Set([...counts.map((row) => row.brand), ...CARS_POPULAR_BRANDS])].sort((a, b) =>
    a.localeCompare(b, "fr"),
  )
  const catalogHref = await carsPath("/cars/vehicules")

  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-28">
      <span className="cars-rule mb-6" />
      <h1 className="font-serif text-4xl font-medium text-amen-text-dark md:text-5xl">{t("brandsPage.title")}</h1>
      <p className="mt-4 max-w-xl text-base leading-relaxed cars-muted">{t("brandsPage.subtitle")}</p>
      <div className="mt-12 grid grid-cols-2 gap-px bg-amen-gray-dark sm:grid-cols-3 lg:grid-cols-4">
        {names.map((brand) => (
          <Link
            key={brand}
            href={`${catalogHref}?brand=${encodeURIComponent(brand)}`}
            className="group bg-amen-bg p-6 transition hover:bg-[#0A0A0A] dark:hover:bg-white"
          >
            <p className="font-serif text-xl font-medium text-amen-text-dark transition group-hover:text-white dark:group-hover:text-[#0A0A0A]">
              {brand}
            </p>
            <p className="mt-2 text-[11px] uppercase tracking-[0.16em] text-amen-text-soft group-hover:text-white/50 dark:group-hover:text-[#0A0A0A]/50">
              {t("brandsPage.count", { count: countMap[brand] || 0 })}
            </p>
          </Link>
        ))}
      </div>
    </main>
  )
}
