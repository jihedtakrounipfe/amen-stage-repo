export function TritonisShopFaq({
  items,
}: {
  items: Array<{ q: string; a: string }>
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {items.map((item) => (
        <div key={item.q} className="ts-faq-item">
          <h3 className="font-serif text-lg font-semibold text-[var(--ts-navy)] dark:text-white">{item.q}</h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ts-text-soft)]">{item.a}</p>
        </div>
      ))}
    </div>
  )
}
