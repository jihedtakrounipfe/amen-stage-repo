import Link from "next/link"
import { ArrowUpRight, Box, Cpu, Home, Laptop, Shirt } from "lucide-react"

const ICONS: Record<string, typeof Box> = {
  electronics: Cpu,
  informatique: Laptop,
  home: Home,
  lifestyle: Shirt,
  default: Box,
}

export function TritonisShopCategoryCard({
  href,
  slug,
  name,
  description,
  productCount,
}: {
  href: string
  slug: string
  name: string
  description?: string
  productCount: number
}) {
  const Icon = ICONS[slug] || ICONS.default
  return (
    <Link href={href} className="ts-category-tile group">
      <div className="flex items-start justify-between gap-3">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--ts-brand-soft)] text-[var(--ts-brand)]">
          <Icon className="h-6 w-6" />
        </span>
        <ArrowUpRight className="h-5 w-5 text-[var(--ts-muted)] transition group-hover:text-[var(--ts-brand)]" />
      </div>
      <h3 className="mt-5 font-serif text-xl font-semibold text-[var(--ts-ink)]">{name}</h3>
      {description ? (
        <p className="mt-2 text-sm leading-relaxed text-[var(--ts-muted)]">{description}</p>
      ) : null}
      <p className="mt-4 text-xs font-bold uppercase tracking-wider text-[var(--ts-brand)]">
        {productCount} produit{productCount > 1 ? "s" : ""} · Acheter
      </p>
    </Link>
  )
}
