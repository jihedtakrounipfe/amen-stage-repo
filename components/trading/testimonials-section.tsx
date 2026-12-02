import { unstable_cache } from "next/cache"
import { BusinessUnit } from "@prisma/client"
import { RatingStars } from "@/components/trading/rating-stars"
import { getTranslations } from "next-intl/server"
import { cookies } from "next/headers"
import { prisma } from "@/lib/prisma"
import { getLocalizedText } from "@/lib/i18n"
import { getCompanyName } from "@/lib/brand"

const getActiveTestimonialsCached = unstable_cache(
  async () =>
    prisma.testimonial.findMany({
      where: { businessUnit: BusinessUnit.TRADING, isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
  ["trading-active-testimonials"],
  { revalidate: 300, tags: ["trading-active-testimonials"] }
)

export async function TestimonialsSection() {
  const cookieStore = await cookies()
  const locale = cookieStore.get("NEXT_LOCALE")?.value || "fr"
  const companyName = getCompanyName("trading")
  const t = await getTranslations({ locale, namespace: "trading" })

  let items: Awaited<ReturnType<typeof getActiveTestimonialsCached>> = []
  try {
    items = await getActiveTestimonialsCached()
  } catch {
    items = []
  }

  if (items.length === 0) return null

  return (
    <section className="cv-auto py-16 md:py-20 px-4 bg-trading-bg-soft relative overflow-hidden">
      <div className="absolute inset-0 opacity-[0.45] bg-noise" />
      <div className="mx-auto max-w-7xl relative z-10">
        <h2 className=" mb-12 text-center text-4xl md:text-5xl font-semibold text-gold-gradient font-serif tracking-tight text-shadow-gold-soft">
          {t("testimonials.title", { companyName })}
        </h2>
        <div className="grid items-stretch gap-10 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const author = getLocalizedText(item.author, locale)
            const role = getLocalizedText(item.role, locale)
            const text = getLocalizedText(item.text, locale)
            const initials =
              item.initials ||
              author
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() || "")
                .join("") ||
              "?"

            return (
              <div
                key={item.id}
                className="p-8 rounded-2xl border border-hairline bg-trading-bg-card luxury-card relative overflow-hidden shadow-luxe hover:shadow-luxe-hover transition-all flex flex-col h-full"
              >
                <div
                  className="quote-gold-shine pointer-events-none absolute top-4 left-4 select-none font-serif text-6xl leading-none"
                  aria-hidden
                >
                  &quot;
                </div>
                <div className="flex-1">
                  <div className="mb-6">
                    <RatingStars value={item.rating} readOnly size="sm" />
                  </div>
                  <p className="text-trading-text-dark mb-6 italic text-lg leading-relaxed relative z-10">
                    &quot;{text}&quot;
                  </p>
                </div>
                <div className="flex items-center space-x-3 mt-auto">
                  <div className="w-12 h-12 rounded-full bg-gold/15 flex items-center justify-center text-trading-text-dark font-semibold text-lg border border-gold/25">
                    {initials}
                  </div>
                  <div>
                    <p className="text-gold font-semibold">{author}</p>
                    {role ? (
                      <p className="text-trading-text-light text-sm">{role}</p>
                    ) : null}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
