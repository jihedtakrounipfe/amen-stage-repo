import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contactez Amen Global Assistance pour votre projet d’import automobile en Tunisie : homologation, douane et accompagnement FCR.",
  alternates: { canonical: "/contact" },
}

export default function AmenContactLayout({ children }: { children: React.ReactNode }) {
  return children
}
