import { redirect } from "next/navigation"

/** Alias : certaines URLs utilisent /ops/client au singulier. */
export default function ClientAliasPage() {
  redirect("/ops/clients")
}
