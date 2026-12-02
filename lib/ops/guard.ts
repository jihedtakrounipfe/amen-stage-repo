import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { canOpenPage, homeFor } from "@/lib/ops/pages"

/**
 * À appeler en tête de chaque page : sans le droit « Page : … » (ou le minimum métier), on renvoie vers
 * la première page ouverte à ce compte. Le menu suit la même règle (lib/ops/pages.ts).
 */
export async function guardPage(path: string) {
  const ctx = await getOpsContext()
  if (canOpenPage(ctx, path)) return ctx
  const host = (await headers()).get("host")
  redirect(opsHref(homeFor(ctx), isOpsPublicHost(host)))
}
