import { guardPage } from "@/lib/ops/guard"
import { headers } from "next/headers"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing } from "@/lib/ops/queries"
import { returnSourceOf } from "@/lib/ops/returns-data"
import { OpsMissing } from "../../_components/shell"
import { OpsLinkButton, OpsPageHeader } from "../../_components/ui"
import { ReturnEntry } from "../../_components/return-entry"
import { loadEntryData } from "../entry-data"

/** Avoir de bureau : retour de marchandise sur plusieurs lignes, rattaché ou non à la pièce d'origine. */
export default async function AvoirPage({ searchParams }: { searchParams: Promise<{ source?: string }> }) {
  await guardPage("/ventes/avoir")
  const ctx = await getOpsContext()
  if (!ctx.canSell && !ctx.canStock) return <p className="text-sm text-slate-600">Ce profil ne peut pas faire d’avoir (droits « Vendre » ou « Stock »).</p>
  const sp = await searchParams
  try {
    const [data, initialSource] = await Promise.all([loadEntryData(ctx), sp.source ? returnSourceOf(ctx, sp.source).catch(() => null) : Promise.resolve(null)])
    const host = (await headers()).get("host")
    const href = (path: string) => opsHref(path, isOpsPublicHost(host))
    const printBase = opsHref("", isOpsPublicHost(host)).replace(/\/$/, "") || "/ops"
    return (
      <div className="space-y-5">
        <OpsPageHeader
          icon="receipt"
          eyebrow="Commercial · bureau"
          title="Avoir / retour"
          description="Retour de marchandise sur une ou plusieurs lignes. Rattaché à la facture ou au BL : prix de la vente et quantités limitées à ce qui a été vendu. L’avoir est déduit de ce que doit le client ou remboursé."
          actions={
            <OpsLinkButton href={href("/ventes?kind=AVOIR")} variant="secondary">
              Voir les avoirs
            </OpsLinkButton>
          }
        />
        {data.locations.length ? (
          <ReturnEntry
            products={data.products}
            customers={data.customers}
            locations={data.locations}
            canEditPrice={ctx.role === "ADMIN" || ctx.canEditPrice}
            printBase={printBase}
            initialSource={initialSource}
          />
        ) : (
          <p className="text-sm text-slate-600">Aucun dépôt, magasin ou voiture n’est attribué à ce compte.</p>
        )}
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
