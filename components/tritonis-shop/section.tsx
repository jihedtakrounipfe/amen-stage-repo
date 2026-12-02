export function TritonisShopSection({
  eyebrow,
  title,
  lead,
  alt,
  children,
  action,
}: {
  eyebrow?: string
  title: string
  lead?: string
  alt?: boolean
  children: React.ReactNode
  action?: React.ReactNode
}) {
  return (
    <section className={alt ? "ts-section ts-section-alt" : "ts-section"}>
      <div className="ts-container">
        <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            {eyebrow ? <p className="ts-eyebrow mb-4">{eyebrow}</p> : null}
            <h2 className="ts-section-title">{title}</h2>
            {lead ? <p className="ts-lead">{lead}</p> : null}
          </div>
          {action}
        </div>
        {children}
      </div>
    </section>
  )
}
