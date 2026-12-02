import { guardPage } from "@/lib/ops/guard"
import { headers } from "next/headers"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing, loadCatalog, loadStocks } from "@/lib/ops/queries"
import { OpsMissing } from "../_components/shell"
import { SaleDesk } from "../_components/sale-desk"
import { saleAllowances } from "@/lib/ops/access"
import { OpsPageHeader } from "../_components/ui"

export default async function CaissePage() {
  await guardPage("/caisse")
  const ctx = await getOpsContext()
  if (!ctx.canSell || !ctx.canShop) return <p className="text-sm text-slate-600">La caisse magasin n’est pas ouverte à ce profil (droit « Caisse magasin »).</p>
  try {
    const [catalog, stocks] = await Promise.all([loadCatalog(ctx), loadStocks(ctx)])
    const locationIds = new Set(catalog.locations.map((location) => location.id))
    const host = (await headers()).get("host")
    const printBase = opsHref("", isOpsPublicHost(host)).replace(/\/$/, "") || ""
    return (
      <div className="space-y-4">
        <OpsPageHeader
          icon="store"
          eyebrow="Point de vente"
          title="Caisse magasin"
          description="Vente au comptoir, en dropshipping ou pour le web. Ticket, BL ou facture, avec le même panier."
        />
        <SaleDesk
          products={catalog.products}
          customers={catalog.customers}
          locations={catalog.locations}
          stocks={stocks
            .filter((row) => locationIds.has(row.locationId))
            .map((row) => ({
              productId: row.productId,
              locationId: row.locationId,
              onHand: row.onHand,
              reserved: row.reserved,
            }))}
          printBase={printBase || "/ops"}
          defaultChannel="MAGASIN"
          {...saleAllowances(ctx)}
          showChannels
        />
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
