import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import { ShopCategoryIconMark } from "./category-icon"
import { SHOP_ICON_TINT, type ShopCategoryIcon } from "@/lib/amen-shop-catalog"

export function ShopCategoryCard({
  href,
  icon,
  name,
  tagline,
  items,
  moqLabel,
  moq,
}: {
  href: string
  icon: ShopCategoryIcon
  name: string
  tagline: string
  items: string[]
  moqLabel: string
  moq: string
}) {
  return (
    <Link href={href} className={`shop-card-link group relative p-6 ${SHOP_ICON_TINT[icon]}`}>
      <span
        className="absolute inset-x-0 top-0 h-1 rounded-t-[0.625rem] bg-[color:var(--tint)] opacity-0 transition group-hover:opacity-100"
        aria-hidden
      />

      <div className="flex items-start justify-between gap-4">
        <span
          className="inline-flex h-12 w-12 items-center justify-center rounded-xl text-[color:var(--tint)]"
          style={{ background: "var(--tint-soft)" }}
        >
          <ShopCategoryIconMark icon={icon} className="h-5 w-5" />
        </span>
        <ArrowUpRight className="h-5 w-5 text-[color:var(--muted)] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[color:var(--tint)]" />
      </div>

      <h3 className="mt-5 text-lg text-[color:var(--ink)]">{name}</h3>
      <p className="mt-1.5 text-sm leading-6 text-[color:var(--muted)]">{tagline}</p>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {items.slice(0, 3).map((item) => (
          <span
            key={item}
            className="rounded-full px-2.5 py-1 text-xs font-medium text-[color:var(--ink-soft)]"
            style={{ background: "var(--tint-soft)" }}
          >
            {item}
          </span>
        ))}
        {items.length > 3 ? (
          <span className="rounded-full px-2.5 py-1 text-xs font-medium text-[color:var(--muted)]">
            +{items.length - 3}
          </span>
        ) : null}
      </div>

      <div className="mt-5 flex items-center gap-2 border-t border-[color:var(--line)] pt-4 text-xs">
        <span className="font-medium text-[color:var(--muted)]">{moqLabel}</span>
        <span className="ml-auto font-semibold text-[color:var(--ink)]">{moq}</span>
      </div>
    </Link>
  )
}
