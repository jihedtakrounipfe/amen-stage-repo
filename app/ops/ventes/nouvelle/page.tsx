import { guardPage } from "@/lib/ops/guard"
import { headers } from "next/headers"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing } from "@/lib/ops/queries"
import { saleAllowances } from "@/lib/ops/access"
import { OpsMissing } from "../../_components/shell"
import { OpsLinkButton, OpsPageHeader } from "../../_components/ui"
import { SaleEntry } from "../../_components/sale-entry"
import { loadEntryData } from "../entry-data"

/** Saisie de bureau d'un BL ou d'une facture (direction, finance, commercial sédentaire), sans passer par l'écran vendeur. */
export default async function NouvellePiecePage() {
  await guardPage("/ventes/nouvelle")
  const ctx = await getOpsContext()
  const allowed = saleAllowances(ctx)
  const kinds = allowed.allowedKinds.filter((kind): kind is "DELIVERY" | "INVOICE" => kind === "DELIVERY" || kind === "INVOICE")
  if (!ctx.canSell || !kinds.length) return <p className="text-sm text-slate-600">Ce profil ne peut pas émettre de BL ni de facture (droits « Émettre des BL » ou « Émettre des factures »).</p>
  try {
    const data = await loadEntryData(ctx)
    const host = (await headers()).get("host")
    const href = (path: string) => opsHref(path, isOpsPublicHost(host))
    const printBase = opsHref("", isOpsPublicHost(host)).replace(/\/$/, "") || "/ops"

    return (
      <div className="space-y-5">
        <OpsPageHeader
          icon="file"
          eyebrow="Commercial · bureau"
          title="Nouvelle pièce"
          description="BL ou facture saisis au bureau : client, stock de sortie, lignes en tableau, remise, un ou plusieurs règlements (espèces, chèque, traite, virement, reste à crédit). Impression A4 après l’enregistrement."
          actions={
            <OpsLinkButton href={href("/ventes")} variant="secondary">
              Retour aux ventes
            </OpsLinkButton>
          }
        />
        {data.locations.length ? (
          <SaleEntry
            kinds={kinds}
            methods={allowed.allowedMethods}
            canEditPrice={allowed.allowPriceEdit || ctx.role === "ADMIN"}
            printBase={printBase}
            timbreMillimes={data.timbreMillimes}
            withholdingRule={data.withholdingRule}
            locations={data.locations}
            stocks={data.stocks}
            products={data.products}
            customers={data.customers}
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
