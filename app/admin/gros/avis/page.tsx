import { redirect } from "next/navigation"

export default function LegacyAvisRedirect() {
  redirect("/admin/gros/detail/avis")
}
