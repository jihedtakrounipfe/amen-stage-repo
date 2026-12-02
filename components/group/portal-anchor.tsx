import type { ReactNode } from "react"

/** Lien externe (sous-domaines) — évite les soucis de navigation avec next/link. */
export function GroupPortalAnchor({
  href,
  className,
  children,
}: {
  href: string
  className?: string
  children: ReactNode
}) {
  return (
    <a href={href} className={className} rel="noopener noreferrer">
      {children}
    </a>
  )
}
