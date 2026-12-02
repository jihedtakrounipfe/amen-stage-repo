import { IfPage } from "@/app/ops/_components/if-page"
import { guardPage } from "@/lib/ops/guard"
import { SearchSelect } from "@/app/ops/_components/search-select"
import Link from "next/link"
import { headers } from "next/headers"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost } from "@/lib/ops/host"
import { isOpsSchemaMissing, loadCatalog, loadStocks } from "@/lib/ops/queries"
import { webAvailable } from "@/lib/ops/stock"
import { formatTnd } from "@/lib/ops/money"
import { OpsMissing } from "../_components/shell"
import { Field, FieldGrid, OpsForm, fieldClass } from "../_components/form"
import { OpsDrawer } from "../_components/drawer"
import { OpsDataTable } from "../_components/data-table"
import { OpsBadge, OpsLinkButton, OpsPageHeader, OpsStatStrip } from "../_components/ui"
import { webReserveAction } from "@/app/actions/ops"
import { valueOf } from "@/lib/ops/packaging"

export default async function RetailPage() {
  await guardPage("/detail")
  const ctx = await getOpsContext()
  const host = (await headers()).get("host")
  const base = isOpsPublicHost(host) ? "" : "/ops"
  try {
    const [stocks, catalog] = await Promise.all([loadStocks(ctx), loadCatalog(ctx)])
    const depot = stocks.filter((row) => row.location.kind === "DEPOT")
    const free = depot.reduce((sum, row) => sum + webAvailable(row), 0)
    const reserved = depot.reduce((sum, row) => sum + row.reserved, 0)

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="store"
          eyebrow="Boutique en ligne"
          title="Dépôt web"
          description="Le site et la vente en gros partagent le dépôt. Une commande web réserve le stock tout de suite ; ce qui est en voiture n’est pas vendable en ligne."
          actions={
            <>
              <IfPage path="/stock"><OpsLinkButton href={`${base}/stock`}>Stock complet</OpsLinkButton></IfPage>
              {ctx.canStock || ctx.canSell ? (
                <OpsDrawer label="Réserver pour le site" title="Réserver pour une commande du site" description="Bloque immédiatement la quantité au dépôt.">
                  <OpsForm action={webReserveAction} submit="Réserver">
                    <Field label="Article">
                      <SearchSelect name="productId" options={catalog.products.map((product) => ({ value: product.id, label: `${product.name}` }))} required quickCreate="product" />
                    </Field>
                    <FieldGrid>
                      <Field label="Quantité">
                        <input name="qty" type="number" min={1} required className={fieldClass} />
                      </Field>
                      <Field label="N° de commande site">
                        <input name="ref" className={fieldClass} />
                      </Field>
                    </FieldGrid>
                  </OpsForm>
                </OpsDrawer>
              ) : null}
            </>
          }
        />

        <OpsStatStrip
          items={[
            { label: "Articles au dépôt", value: String(depot.length), icon: "package", tone: "violet" },
            { label: "Unités libres", value: String(free), icon: "check", tone: "emerald" },
            { label: "Réservées web", value: String(reserved), icon: "cart", tone: "amber" },
            {
              label: "Valeur libre",
              icon: "box",
              tone: "sky",
              value: formatTnd(depot.reduce((sum, row) => sum + valueOf(webAvailable(row), ctx.canSeeCosts ? row.product.costMillimes : row.product.sellMillimes, row.product), 0)),
            },
          ]}
        />

        <OpsDataTable
          title="Disponible pour le site"
          empty="Rien en dépôt."
          rows={depot.map((row) => ({ ...row, id: row.productId }))}
          columns={[
            {
              key: "product",
              header: "Article",
              cell: (row) => (
                <div>
                  <p className="font-semibold">{row.product.name}</p>
                  <p className="text-xs text-[#64748b]">{row.product.sku}</p>
                </div>
              ),
            },
            { key: "onHand", header: "Sur place", cell: (row) => row.onHand },
            {
              key: "reserved",
              header: "Réservé",
              cell: (row) => <OpsBadge tone={row.reserved ? "warn" : "neutral"}>{row.reserved}</OpsBadge>,
            },
            {
              key: "free",
              header: "Libre web",
              cell: (row) => <span className="font-semibold">{webAvailable(row)}</span>,
            },
            { key: "price", header: "Prix HT", cell: (row) => formatTnd(row.product.sellMillimes) },
          ]}
        />

      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
