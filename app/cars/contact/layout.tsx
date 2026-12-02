import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contactez Amen Cars pour une voiture d’occasion en Tunisie. Réponse rapide, accompagnement Amen Global Assistance.",
  alternates: { canonical: "/contact" },
}

export default function CarsContactLayout({ children }: { children: React.ReactNode }) {
  return children
}
