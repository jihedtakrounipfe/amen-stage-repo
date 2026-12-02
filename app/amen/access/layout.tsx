import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Accès client",
  robots: {
    index: false,
    follow: false,
    googleBot: { index: false, follow: false },
  },
}

export default function AmenAccessLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
