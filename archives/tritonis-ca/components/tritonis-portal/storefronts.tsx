import Image from "next/image"
import { GroupPortalAnchor } from "@/components/group/portal-anchor"
import type { TritonisPortalLink } from "@/lib/tritonis-portal-links"

type Portal = TritonisPortalLink & {
  title: string
  description: string
}

export function TritonisPortalStorefronts({
  portals,
  openMotors,
  openShop,
  picksLabel,
  nowSelling,
  sectionTitle,
}: {
  portals: Portal[]
  openMotors: string
  openShop: string
  picksLabel: string
  nowSelling: string
  sectionTitle: string
}) {
  const motors = portals.find((portal) => portal.id === "motors") ?? portals[0]
  const shop = portals.find((portal) => portal.id === "shop") ?? portals[1] ?? portals[0]

  return (
    <section id="portails" className="tritonis-floors">
      <div className="tritonis-floors__intro">
        <p>{nowSelling}</p>
        <h2>{sectionTitle}</h2>
        <span>{picksLabel}</span>
      </div>
      <div className="tritonis-floors__grid">
        <Floor portal={motors} cta={openMotors} />
        <Floor portal={shop} cta={openShop} />
      </div>
    </section>
  )
}

function Floor({
  portal,
  cta,
}: {
  portal: Portal
  cta: string
}) {
  return (
    <article id={`vitrine-${portal.id}`} className={`tritonis-floor tritonis-floor--${portal.id}`}>
      <GroupPortalAnchor href={portal.href} className="tritonis-floor__cover">
        <span className="tritonis-floor__media">
          <Image
            src={portal.coverSrc}
            alt={portal.brand}
            fill
            className="tritonis-floor__img"
            sizes="(min-width:960px) 44vw, 100vw"
            unoptimized
            priority={portal.id === "motors"}
          />
        </span>
      </GroupPortalAnchor>

      <div className="tritonis-floor__body">
        <div className="tritonis-floor__brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={portal.logoSrc}
            alt={portal.brand}
            width={portal.logoWidth}
            height={portal.logoHeight}
            className="tritonis-floor__logo"
            decoding="async"
          />
          <h3>{portal.title}</h3>
        </div>
        <p className="tritonis-floor__desc">{portal.description}</p>
        <GroupPortalAnchor href={portal.href} className="tritonis-floor__enter">
          {cta}
        </GroupPortalAnchor>
      </div>
    </article>
  )
}
