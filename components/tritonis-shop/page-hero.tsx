export function TritonisShopPageHero({
  eyebrow,
  title,
  lead,
  centered = true,
}: {
  eyebrow?: string
  title: string
  lead?: string
  centered?: boolean
}) {
  return (
    <section className="ts-page-hero">
      <div className="ts-hero-mesh pointer-events-none absolute inset-0 opacity-80" aria-hidden />
      <div className="ts-container relative z-10 py-10 md:py-14">
        <div className={centered ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
          {eyebrow ? <p className="ts-eyebrow-lite text-white/75">{eyebrow}</p> : null}
          <h1 className="ts-hero-title mt-3 text-white">{title}</h1>
          {lead ? <p className="mt-4 text-base leading-relaxed text-white/72 md:text-lg">{lead}</p> : null}
        </div>
      </div>
    </section>
  )
}
