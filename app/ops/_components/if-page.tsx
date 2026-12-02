import { getOpsContext } from "@/lib/ops/context"
import { canOpenPage } from "@/lib/ops/pages"

/** N'affiche son contenu (lien, bouton) que si le compte peut ouvrir la page visée. */
export async function IfPage({ path, children }: { path: string; children: React.ReactNode }) {
  const ctx = await getOpsContext()
  return canOpenPage(ctx, path) ? <>{children}</> : null
}
