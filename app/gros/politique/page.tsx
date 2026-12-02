import type { Metadata } from "next"
import Link from "next/link"
import { cookies } from "next/headers"
import { getTranslations } from "next-intl/server"
import { ArrowRight, FileCheck2, Globe2, PackageCheck, ShieldCheck } from "lucide-react"
import { ShopSourcingMapSection } from "@/components/gros/sourcing-map-section"
import { grosPath } from "@/lib/gros-path"

export const dynamic = "force-dynamic"

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "gros.policy" })
  return { title: t("metaTitle"), description: t("metaDescription") }
}

export default async function ShopPolicyPage() {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "gros" })
  const requestHref = await grosPath("/gros/demande")
  const catalogHref = await grosPath("/gros/categories")
  const sourcingHighlights = [1, 2, 3].map((n) => ({
    title: t(`policy.originsHighlight${n}Title`),
    text: t(`policy.originsHighlight${n}Text`),
  }))

  const criteria = [
    { icon: ShieldCheck, title: t("policy.item1Title"), text: t("policy.item1Text") },
    { icon: PackageCheck, title: t("policy.item2Title"), text: t("policy.item2Text") },
    { icon: FileCheck2, title: t("policy.item3Title"), text: t("policy.item3Text") },
    { icon: Globe2, title: t("policy.item4Title"), text: t("policy.item4Text") },
  ]

  const guarantees = [1, 2, 3].map((n) => ({
    title: t(`policy.guarantee${n}Title`),
    text: t(`policy.guarantee${n}Text`),
  }))

  return (
    <main>
      <section className="shop-hero on-dark px-4 pb-20 pt-16 text-white md:pb-24 md:pt-24">
        <div className="absolute inset-0 shop-mesh" aria-hidden />
        <div className="absolute inset-0 shop-grid-lines opacity-50" aria-hidden />
        <div className="relative mx-auto max-w-3xl">
          <p className="shop-eyebrow">{t("policy.badge")}</p>
          <h1 className="mt-3 text-4xl md:text-6xl">{t("policy.title")}</h1>
          <p className="mt-6 text-base leading-8 text-white/65 md:text-lg">{t("policy.lead")}</p>
        </div>
      </section>

      <section className="px-4 py-20 md:py-28">
        <div className="mx-auto max-w-6xl">
          <div className="mb-12 max-w-xl">
            <h2 className="text-3xl md:text-5xl">{t("policy.criteriaTitle")}</h2>
            <p className="mt-4 text-base leading-7 text-[color:var(--muted)]">{t("policy.criteriaLead")}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {criteria.map((item, index) => (
              <div key={item.title} className="shop-card p-8">
                <div className="flex items-start justify-between gap-4">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[color:var(--brand)]/12 text-[color:var(--brand)]">
                    <item.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="text-sm font-bold text-[color:var(--line)]">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </div>
                <h3 className="mt-6 text-xl">{item.title}</h3>
                <p className="mt-2.5 text-sm leading-7 text-[color:var(--muted)]">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[color:var(--bg-alt)] px-4 py-20 md:py-28">
        <div className="mx-auto max-w-6xl">
          <ShopSourcingMapSection
            title={t("policy.originsTitle")}
            lead={t("policy.originsLead")}
            highlights={sourcingHighlights}
            cta={t("policy.originsCta")}
            href={catalogHref}
            mapBadge={t("policy.originsMapBadge")}
            mapFoot={t("policy.originsMapFoot")}
          />
        </div>
      </section>

      <section className="px-4 py-20 md:py-28">
        <div className="mx-auto max-w-6xl">
          <h2 className="mb-12 max-w-xl text-3xl md:text-4xl">{t("policy.guaranteesTitle")}</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {guarantees.map((item, index) => (
              <div key={item.title} className="shop-card p-8">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[color:var(--line)] text-lg font-bold text-[color:var(--brand)]">
                  {index + 1}
                </span>
                <h3 className="mt-6 text-xl">{item.title}</h3>
                <p className="mt-2.5 text-sm leading-7 text-[color:var(--muted)]">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 pb-20 md:pb-28">
        <div className="mx-auto max-w-6xl">
          <div className="on-dark relative overflow-hidden rounded-xl bg-[#1a1a1a] px-8 py-16 text-center text-white md:px-14 md:py-20">
            <div className="absolute inset-0 shop-mesh opacity-80" aria-hidden />
            <div className="relative mx-auto max-w-2xl">
              <h2 className="text-3xl md:text-5xl">{t("policy.ctaTitle")}</h2>
              <p className="mx-auto mt-5 max-w-lg text-base leading-8 text-white/60">{t("policy.ctaText")}</p>
              <Link href={requestHref} className="shop-btn-accent mt-10">
                {t("policy.cta")}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
