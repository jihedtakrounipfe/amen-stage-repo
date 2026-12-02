"use client"

import Link from "next/link"
import dynamic from "next/dynamic"
import type { LucideIcon } from "lucide-react"
import { ArrowRight, Globe2, ShieldCheck, SlidersHorizontal } from "lucide-react"

const ShopSourcingWorldMap = dynamic(
  () => import("@/components/gros/sourcing-world-map").then((mod) => mod.ShopSourcingWorldMap),
  {
    ssr: false,
    loading: () => <div className="shop-sourcing-map shop-sourcing-map--loading" />,
  }
)

type Highlight = {
  title: string
  text: string
}

const HIGHLIGHT_ICONS: LucideIcon[] = [Globe2, ShieldCheck, SlidersHorizontal]

export function ShopSourcingMapSection({
  title,
  lead,
  highlights,
  cta,
  href,
  mapBadge,
  mapFoot,
}: {
  title: string
  lead: string
  highlights: Highlight[]
  cta: string
  href: string
  mapBadge: string
  mapFoot: string
}) {
  return (
    <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-14">
      <div>
        <p className="shop-eyebrow !text-[color:var(--brand)]">{mapBadge}</p>
        <h2 className="mt-3 text-3xl md:text-4xl lg:text-[2.65rem] lg:leading-tight">{title}</h2>
        <p className="mt-5 text-base leading-8 text-[color:var(--muted)]">{lead}</p>

        <ul className="mt-8 space-y-3">
          {highlights.map((item, index) => {
            const Icon = HIGHLIGHT_ICONS[index] ?? Globe2
            return (
              <li key={item.title} className="shop-sourcing-highlight">
                <span className="shop-sourcing-highlight__icon" aria-hidden>
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-semibold text-[color:var(--ink)]">{item.title}</p>
                  <p className="mt-0.5 text-sm leading-6 text-[color:var(--muted)]">{item.text}</p>
                </div>
              </li>
            )
          })}
        </ul>

        <Link href={href} className="shop-btn-outline mt-9">
          {cta}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <ShopSourcingWorldMap badge={mapBadge} foot={mapFoot} />
    </div>
  )
}
