import { TritonisPortalFooter } from "@/components/tritonis-portal/footer"
import { TritonisPortalHeader } from "@/components/tritonis-portal/header"
import { TritonisPortalHeroVisual } from "@/components/tritonis-portal/hero-visual"
import { TritonisPortalStorefronts } from "@/components/tritonis-portal/storefronts"
import { cookies } from "next/headers"
import { getTranslations } from "next-intl/server"
import { TritonisPortalStructuredData } from "@/components/tritonis-portal/structured-data"
import { ScrollToSection, StripUrlHash, SyncDocumentLocale } from "@/components/group/scroll-to-section"
import { getTritonisPortalLinks } from "@/lib/tritonis-portal-links"
import { getTritonisPortalHeroSlides } from "@/lib/tritonis-portal-hero"
import { TRADING_EMAIL, TRADING_PHONE_DISPLAY, TRADING_PHONE_TEL } from "@/lib/trading-contact"

export default async function TritonisPortalHomePage() {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "tritonisPortal" })
  const year = new Date().getFullYear()

  const portals = getTritonisPortalLinks().map((portal) => {
    const content = (t.raw(`portalsContent.${portal.id}`) || {}) as {
      title?: string
      description?: string
      bullets?: string[]
    }
    return {
      ...portal,
      title: content.title || portal.title,
      description: content.description || portal.description,
      bullets: content.bullets?.length ? content.bullets : portal.bullets,
    }
  })

  const heroSlides = getTritonisPortalHeroSlides()

  const services = [
    { title: t("highlights.qualityTitle"), text: t("highlights.qualityText") },
    { title: t("highlights.varietyTitle"), text: t("highlights.varietyText") },
    { title: t("highlights.worldwideTitle"), text: t("highlights.worldwideText") },
  ]

  return (
    <div className="tritonis-portal min-h-screen">
      <StripUrlHash />
      <SyncDocumentLocale />
      <TritonisPortalStructuredData />
      <TritonisPortalHeader />

      <main>
        <section className="tritonis-hero" aria-labelledby="tritonis-hero-title">
          <div className="tritonis-hero__plane">
            <div className="tritonis-hero__copy">
              <p className="tritonis-hero__brand">Tritonis</p>
              <h1 id="tritonis-hero-title">
                {t("hero.title")} {t("hero.titleLine2")}
              </h1>
              <p className="tritonis-hero__lead">{t("hero.lead")}</p>
              <div className="tritonis-hero__actions">
                <ScrollToSection id="portails" className="tritonis-btn tritonis-btn--primary">
                  {t("hero.ctaPortals")}
                </ScrollToSection>
                <ScrollToSection id="contact" className="tritonis-btn tritonis-btn--ghost">
                  {t("hero.ctaContact")}
                </ScrollToSection>
              </div>
            </div>
            <TritonisPortalHeroVisual slides={heroSlides} />
          </div>
        </section>

        <TritonisPortalStorefronts
          portals={portals}
          openMotors={t("portals.enterMotors")}
          openShop={t("portals.enterShop")}
          picksLabel={t("portals.lead")}
          nowSelling={t("portals.label")}
          sectionTitle={t("portals.title")}
        />

        <section id="groupe" className="tritonis-trust">
          <div className="tritonis-trust__inner">
            <header className="tritonis-trust__head">
              <p>{t("about.label")}</p>
              <h2>{t("about.title")}</h2>
              <p className="tritonis-trust__lead">{t("about.lead")}</p>
            </header>
            <ul>
              {services.map((service, index) => (
                <li key={service.title}>
                  <em>{String(index + 1).padStart(2, "0")}</em>
                  <h3>{service.title}</h3>
                  <span>{service.text}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="contact" className="tritonis-quote">
          <div className="tritonis-quote__inner">
            <div className="tritonis-quote__text">
              <h2>{t("cta.title")}</h2>
              <p>{t("cta.lead")}</p>
            </div>
            <div className="tritonis-quote__actions">
              <a href={`tel:${TRADING_PHONE_TEL}`}>{TRADING_PHONE_DISPLAY}</a>
              <a href={`mailto:${TRADING_EMAIL}`}>{TRADING_EMAIL}</a>
            </div>
          </div>
        </section>
      </main>

      <TritonisPortalFooter
        portals={portals.map((portal) => ({
          id: portal.id,
          href: portal.href,
          brand: portal.brand,
        }))}
        year={year}
      />
    </div>
  )
}
