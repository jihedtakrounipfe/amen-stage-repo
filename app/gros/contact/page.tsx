import type { Metadata } from "next"
import { cookies } from "next/headers"
import { getTranslations } from "next-intl/server"
import { Clock, Mail, MapPin, Phone } from "lucide-react"
import { ShopContactForm } from "@/components/gros/contact-form"
import { GrosLogo } from "@/components/gros/logo"
import { AMEN_EMAIL, AMEN_PHONE_DISPLAY, AMEN_PHONE_TEL } from "@/lib/amen-contact"

export const dynamic = "force-dynamic"

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "gros.contact" })
  return { title: t("metaTitle"), description: t("metaDescription") }
}

export default async function ShopContactPage() {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "gros.contact" })

  return (
    <main>
      <section className="px-4 pb-8 pt-10 md:pt-14">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-8 flex justify-center">
            <GrosLogo variant="full" size="full" priority />
          </div>
          <h1 className="text-4xl md:text-5xl">{t("title")}</h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-[color:var(--muted)]">
            {t("lead")}
          </p>
        </div>
      </section>

      <section className="px-4 pb-16 md:pb-20">
        <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-8">
          <div className="space-y-3">
            <a
              href={`tel:${AMEN_PHONE_TEL}`}
              className="shop-card block p-5 transition hover:border-[color:var(--brand)]"
            >
              <Phone className="h-4 w-4 text-[color:var(--brand)]" />
              <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                {t("phone")}
              </p>
              <p className="mt-1.5 text-2xl font-semibold md:text-3xl">{AMEN_PHONE_DISPLAY}</p>
            </a>
            <a
              href={`mailto:${AMEN_EMAIL}`}
              className="shop-card block p-5 transition hover:border-[color:var(--brand)]"
            >
              <Mail className="h-4 w-4 text-[color:var(--brand)]" />
              <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                {t("email")}
              </p>
              <p className="mt-1.5 break-all text-base font-medium">{AMEN_EMAIL}</p>
            </a>
            <div className="shop-card p-5">
              <Clock className="h-4 w-4 text-[color:var(--brand)]" />
              <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                {t("hours")}
              </p>
              <p className="mt-1.5 text-base">{t("hoursWeek")}</p>
              <p className="mt-0.5 text-base">{t("hoursSat")}</p>
            </div>
            <div className="shop-card p-5">
              <MapPin className="h-4 w-4 text-[color:var(--brand)]" />
              <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-[color:var(--muted)]">
                {t("areaTitle")}
              </p>
              <p className="mt-1.5 text-base">{t("areaValue")}</p>
            </div>
          </div>

          <ShopContactForm />
        </div>
      </section>
    </main>
  )
}
