import type { Metadata } from "next"
import Link from "next/link"
import { cookies } from "next/headers"
import { getTranslations } from "next-intl/server"
import { carsPath } from "@/lib/cars-path"

export const dynamic = "force-dynamic"

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "cars.guidePage" })
  return { title: t("metaTitle"), description: t("metaDescription") }
}

export default async function CarsGuidePage() {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "cars.guidePage" })
  const steps = [
    { title: t("s1Title"), text: t("s1Text") },
    { title: t("s2Title"), text: t("s2Text") },
    { title: t("s3Title"), text: t("s3Text") },
    { title: t("s4Title"), text: t("s4Text") },
  ]
  const vehiculesHref = await carsPath("/cars/vehicules")
  const contactHref = await carsPath("/cars/contact")

  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-28 sm:px-6">
      <h1 className="font-serif text-4xl font-medium text-amen-text-dark md:text-5xl">{t("title")}</h1>
      <p className="mt-3 text-lg cars-muted">{t("lead")}</p>
      <ol className="mt-8 space-y-4">
        {steps.map((step, index) => (
          <li key={step.title} className="cars-card rounded-xl p-5">
            <p className="font-serif text-2xl font-medium text-amen-text-dark/25">0{index + 1}</p>
            <h2 className="mt-2 font-serif text-xl font-medium">{step.title}</h2>
            <p className="mt-2 text-sm leading-relaxed cars-muted">{step.text}</p>
          </li>
        ))}
      </ol>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link
          href={vehiculesHref}
          className="cars-accent-btn inline-flex h-12 items-center justify-center rounded-lg px-6 text-sm font-extrabold"
        >
          {t("cta")}
        </Link>
        <Link
          href={contactHref}
          className="cars-input inline-flex h-12 items-center justify-center rounded-lg px-6 text-sm font-bold"
        >
          {t("contact")}
        </Link>
      </div>
    </main>
  )
}
