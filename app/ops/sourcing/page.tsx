import { IfPage } from "@/app/ops/_components/if-page"
import { guardPage } from "@/lib/ops/guard"
import Link from "next/link"
import { headers } from "next/headers"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost } from "@/lib/ops/host"
import { isOpsSchemaMissing, loadCatalog, loadSourcingDocs } from "@/lib/ops/queries"
import { formatTnd } from "@/lib/ops/money"
import { documentStatus, formatWhen } from "@/lib/ops/labels"
import { OpsMissing } from "../_components/shell"
import { Field, FieldGrid, OpsForm, fieldClass } from "../_components/form"
import { OpsDrawer } from "../_components/drawer"
import { OpsDataTable } from "../_components/data-table"
import { OpsBadge, OpsLinkButton, OpsPageHeader, OpsStatStrip } from "../_components/ui"
import { sourcingAction } from "@/app/actions/ops"

export default async function SourcingPage() {
  await guardPage("/sourcing")
  const ctx = await getOpsContext()
  const host = (await headers()).get("host")
  const base = isOpsPublicHost(host) ? "" : "/ops"
  try {
    const [catalog, docs] = await Promise.all([loadCatalog(ctx), loadSourcingDocs(ctx)])
    const ht = docs.filter((d) => d.status !== "CANCELLED").reduce((sum, d) => sum + d.htMillimes, 0)
    const paid = docs.filter((d) => d.status !== "CANCELLED").reduce((sum, d) => sum + d.paidMillimes, 0)

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="sparkles"
          eyebrow="Prestations"
          title="Sourcing"
          description="Honoraires de sourcing, sans stock. Les pièces apparaissent aussi dans Ventes & factures."
          actions={
            <>
              <IfPage path="/ventes"><OpsLinkButton href={`${base}/ventes`}>Ventes & factures</OpsLinkButton></IfPage>
              {ctx.canSell ? (
                <OpsDrawer label="Facturer une prestation" title="Facturer une prestation de sourcing">
                  <OpsForm action={sourcingAction} submit="Créer la facture">
                    <Field label="Client">
                      <select name="customerId" className={fieldClass}>
                        <option value="">Sans client nommé</option>
                        {catalog.customers.map((customer) => (
                          <option key={customer.id} value={customer.id}>
                            {customer.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Libellé">
                      <input name="label" placeholder="Honoraires de sourcing" className={fieldClass} />
                    </Field>
                    <FieldGrid>
                      <Field label="Montant HT (TND)">
                        <input name="amount" required inputMode="decimal" className={fieldClass} />
                      </Field>
                      <Field label="Encaissé maintenant (TND)">
                        <input name="paid" inputMode="decimal" className={fieldClass} />
                      </Field>
                      <Field label="Mode">
                        <select name="method" className={fieldClass}>
                          <option value="TRANSFER">Virement</option>
                          <option value="CASH">Espèces</option>
                          <option value="CHECK">Chèque</option>
                        </select>
                      </Field>
                      <Field label="Note">
                        <input name="note" className={fieldClass} />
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
            { label: "Prestations", value: String(docs.length), icon: "file", tone: "violet" },
            { label: "Facturé HT", value: formatTnd(ht), icon: "trend", tone: "sky" },
            { label: "Encaissé", value: formatTnd(paid), icon: "coins", tone: "emerald" },
            { label: "Reste à encaisser", value: formatTnd(Math.max(0, docs.reduce((s, d) => s + d.totalMillimes - d.paidMillimes, 0))), icon: "wallet", tone: "amber" },
          ]}
        />

        <OpsDataTable
          title="Honoraires facturés"
          empty="Aucune prestation pour le moment."
          rows={docs}
          columns={[
            {
              key: "number",
              header: "Pièce",
              cell: (row) => (
                <div>
                  <Link href={`${base}/ventes/${row.id}/print`} className="font-semibold text-slate-900 hover:text-violet-700 hover:underline">{row.number}</Link>
                  <p className="text-xs text-[#64748b]">{formatWhen(row.createdAt)}</p>
                </div>
              ),
            },
            { key: "customer", header: "Client", cell: (row) => row.customer?.name || "—" },
            { key: "note", header: "Note", cell: (row) => row.note || "—" },
            {
              key: "status",
              header: "Statut",
              cell: (row) => <OpsBadge tone={row.status === "PAID" ? "good" : "warn"}>{documentStatus(row.status)}</OpsBadge>,
            },
            { key: "ht", header: "HT", cell: (row) => formatTnd(row.htMillimes) },
            { key: "paid", header: "Payé", cell: (row) => formatTnd(row.paidMillimes) },
          ]}
        />

      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
