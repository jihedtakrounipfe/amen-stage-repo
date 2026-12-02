import { redirect } from "next/navigation"

export const dynamic = "force-dynamic"

export default function GestionRisquesRedirectPage() {
  redirect("/amen/pourquoi-nous")
}
