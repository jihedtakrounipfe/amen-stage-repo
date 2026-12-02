import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function ShopSection({
  eyebrow,
  title,
  lead,
  alt,
  action,
  children,
  className,
  headerClassName,
}: {
  eyebrow?: string
  title: string
  lead?: string
  alt?: boolean
  action?: ReactNode
  children?: ReactNode
  className?: string
  headerClassName?: string
}) {
  return (
    <section
      className={cn(
        "shop-section",
        alt && "shop-section-alt",
        className,
      )}
    >
      <div className="shop-container">
        <header className={cn("shop-section-header", action && "shop-section-header--split", headerClassName)}>
          <div className="min-w-0">
            {eyebrow ? <p className="shop-eyebrow-lite">{eyebrow}</p> : null}
            <h2 className="shop-heading">{title}</h2>
            {lead ? <p className="shop-lead">{lead}</p> : null}
          </div>
          {action}
        </header>
        {children}
      </div>
    </section>
  )
}
