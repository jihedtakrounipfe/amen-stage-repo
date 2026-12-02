import { Plus } from "lucide-react"

export function ShopFaq({ items }: { items: Array<{ q: string; a: string }> }) {
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <details key={item.q} className="shop-card group px-6 py-5 open:shadow-md">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 font-semibold text-[color:var(--ink)] [&::-webkit-details-marker]:hidden">
            {item.q}
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[color:var(--bg-alt)] text-[color:var(--brand)] transition group-open:rotate-45">
              <Plus className="h-4 w-4" />
            </span>
          </summary>
          <p className="mt-4 pr-12 text-sm leading-7 text-[color:var(--muted)]">{item.a}</p>
        </details>
      ))}
    </div>
  )
}
