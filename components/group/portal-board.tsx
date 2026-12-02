import Image from "next/image"
import { ArrowUpRight } from "lucide-react"
import { PortalBrandLogo } from "./portal-brand-logo"
import { GroupPortalAnchor } from "./portal-anchor"
import type { GroupPortalLink } from "@/lib/group-portal-links"

type Portal = GroupPortalLink & {
  title: string
  description: string
}

export function GroupPortalBoard({
  portals,
  openLabel,
}: {
  portals: Portal[]
  openLabel: string
}) {
  const feature = portals.find((portal) => portal.id === "shop") ?? portals[0]
  const side = portals.filter((portal) => portal.id !== feature.id)

  return (
    <div id="portails" className="group-board__grid">
      <BoardPanel portal={feature} openLabel={openLabel} featured />
      {side.map((portal) => (
        <BoardPanel key={portal.id} portal={portal} openLabel={openLabel} />
      ))}
    </div>
  )
}

function BoardPanel({
  portal,
  openLabel,
  featured = false,
}: {
  portal: Portal
  openLabel: string
  featured?: boolean
}) {
  const teaser = featured ? portal.description : portal.bullets.join(" · ")

  return (
    <GroupPortalAnchor
      href={portal.href}
      className={`group-board__panel group-board__panel--${portal.id}${featured ? " is-feature" : ""}`}
    >
      <Image
        src={portal.coverSrc}
        alt=""
        fill
        className="group-board__photo"
        sizes={featured ? "(min-width:1024px) 62vw, 100vw" : "(min-width:1024px) 32vw, 100vw"}
        unoptimized
        priority={featured}
      />
      <span className="group-board__shade" aria-hidden />
      <div className="group-board__body">
        <div className="group-board__logo">
          <PortalBrandLogo portal={portal} tone="on-dark" />
        </div>
        <h2>{portal.title}</h2>
        <p>{teaser}</p>
        <span className="group-board__open">
          {openLabel}
          <ArrowUpRight className="h-4 w-4" aria-hidden />
        </span>
      </div>
    </GroupPortalAnchor>
  )
}
