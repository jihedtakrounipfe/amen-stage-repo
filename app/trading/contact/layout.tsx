import type { Metadata } from "next"
import { getCompanyName, replaceCompanyName } from "@/lib/brand"

const companyName = getCompanyName("trading")

export const metadata: Metadata = {
  title: "Contact",
  description: replaceCompanyName(
    `Contactez ${companyName} pour un devis véhicule neuf ou d’occasion à l’export.`,
    companyName,
  ),
  alternates: { canonical: "/trading/contact" },
}

export default function TradingContactLayout({ children }: { children: React.ReactNode }) {
  return children
}
