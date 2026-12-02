import type { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Accès technique",
  robots: {
    index: false,
    follow: false,
    googleBot: { index: false, follow: false },
  },
}

/**
 * Page de protection temporaire (préprod).
 * Absente du web public sauf si ENABLE_DEV_PROTECTION=true —
 * évite le signal Safe Browsing « pages trompeuses ».
 */
export default function DevLoginLayout({
  children,
}: {
  children: React.ReactNode
}) {
  if (process.env.ENABLE_DEV_PROTECTION !== "true") {
    notFound()
  }

  return children
}
