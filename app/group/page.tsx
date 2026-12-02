import { GroupFooter } from "@/components/group/group-footer"
import { GroupHeader } from "@/components/group/group-header"
import { GroupPortalBoard } from "@/components/group/portal-board"
import { cookies } from "next/headers"
import { getTranslations } from "next-intl/server"
import { GroupStructuredData } from "@/components/group/structured-data"
import { StripUrlHash, SyncDocumentLocale } from "@/components/group/scroll-to-section"
import { getGroupPortalLinks } from "@/lib/group-portal-links"
import { AMEN_EMAIL, AMEN_PHONE_DISPLAY, AMEN_PHONE_TEL } from "@/lib/amen-contact"

export default async function GroupHomePage() {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const t = await getTranslations({ locale, namespace: "group" })
  const year = new Date().getFullYear()

  const portals = getGroupPortalLinks().map((portal) => {
    const content = t.raw(`portalsContent.${portal.id}`) as {
      title: string
      subtitle?: string
      description: string
      bullets: string[]
    }
    return {
      ...portal,
      title: content.title,
      subtitle: content.subtitle,
      description: content.description,
      bullets: content.bullets,
    }
  })

  const facts = [
    { index: "01", title: t("pillars.rolesTitle"), text: t("pillars.rolesText") },
    { index: "02", title: t("pillars.networkTitle"), text: t("pillars.networkText") },
    { index: "03", title: t("pillars.brandTitle"), text: t("pillars.brandText") },
  ]

  return (
    <div className="group-portal min-h-screen">
      <StripUrlHash />
      <SyncDocumentLocale />
      <GroupStructuredData />
      <GroupHeader />

      <main>
        <section className="group-board">
          <div className="group-board__intro">
            <h1>
              {t("hero.title")}
              <span>{t("hero.titleLine2")}</span>
            </h1>
          </div>
          <GroupPortalBoard portals={portals} openLabel={t("portals.open")} />
        </section>

        <section id="groupe" className="group-about">
          <div className="group-about__inner">
            <p className="group-about__hook">{t("hero.lead")}</p>
            <div className="group-about__lead">
              <h2>{t("about.title")}</h2>
              <p>{t("about.lead")}</p>
            </div>
            <ul className="group-about__facts">
              {facts.map((fact) => (
                <li key={fact.index}>
                  <span aria-hidden>{fact.index}</span>
                  <h3>{fact.title}</h3>
                  <p>{fact.text}</p>
                </li>
              ))}
            </ul>
            <div className="group-about__contact">
              <a href={`tel:${AMEN_PHONE_TEL}`}>{AMEN_PHONE_DISPLAY}</a>
              <a href={`mailto:${AMEN_EMAIL}`}>{AMEN_EMAIL}</a>
            </div>
          </div>
        </section>
      </main>

      <GroupFooter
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
