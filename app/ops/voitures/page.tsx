import { guardPage } from "@/lib/ops/guard"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsSchemaMissing, loadCatalog } from "@/lib/ops/queries"
import { formatTnd } from "@/lib/ops/money"
import { OpsMissing } from "../_components/shell"
import { Field, FieldGrid, OpsForm, fieldClass } from "../_components/form"
import { OpsDrawer } from "../_components/drawer"
import { OpsDataTable } from "../_components/data-table"
import { OpsBadge, OpsPageHeader, OpsStatStrip } from "../_components/ui"
import { chargeAction, vehicleAction, vehicleSaleAction } from "@/app/actions/ops"

const STATUS: Record<string, string> = { IN_STOCK: "En stock", RESERVED: "Réservé", SOLD: "Vendu" }

export default async function VehiclesPage() {
  await guardPage("/voitures")
  const ctx = await getOpsContext()
  try {
    const catalog = await loadCatalog(ctx)
    const costOf = (vehicle: (typeof catalog.vehicles)[number]) => vehicle.purchaseMillimes + vehicle.charges.reduce((sum, charge) => sum + charge.amountMillimes, 0)
    const inStock = catalog.vehicles.filter((v) => v.status === "IN_STOCK")
    const stockValue = inStock.reduce((sum, vehicle) => sum + costOf(vehicle), 0)

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="truck"
          eyebrow="Activité voitures"
          title="Parc véhicules"
          description="Achat-revente de véhicules : une fiche par VIN, marge = prix de vente − achat − frais (assurance, retouches…)."
          actions={
            ctx.canSell || ctx.canStock ? (
              <OpsDrawer label="Entrée en stock" title="Nouveau véhicule">
                <OpsForm action={vehicleAction} submit="Enregistrer le véhicule">
                  <FieldGrid>
                    <Field label="Marque et modèle">
                      <input name="label" required className={fieldClass} />
                    </Field>
                    <Field label="VIN">
                      <input name="vin" required className={fieldClass} />
                    </Field>
                    <Field label="Prix d’achat (TND)">
                      <input name="purchase" required inputMode="decimal" className={fieldClass} />
                    </Field>
                    <Field label="Premier frais (libellé)">
                      <input name="chargeLabel" className={fieldClass} placeholder="Assurance" />
                    </Field>
                    <Field label="Montant du frais (TND)">
                      <input name="charge" inputMode="decimal" className={fieldClass} />
                    </Field>
                  </FieldGrid>
                </OpsForm>
              </OpsDrawer>
            ) : null
          }
        />

        <OpsStatStrip
          items={[
            { label: "En stock", value: String(inStock.length), hint: `${catalog.vehicles.length} fiche(s) au total`, icon: "truck", tone: "violet" },
            { label: "Valeur de revient", value: formatTnd(stockValue), hint: "Achat + frais", icon: "box", tone: "sky" },
            { label: "Vendus", value: String(catalog.vehicles.filter((v) => v.status === "SOLD").length), icon: "check", tone: "emerald" },
          ]}
        />

        <OpsDataTable
          title="Véhicules"
          empty="Aucun véhicule. Utilisez « Entrée en stock »."
          rows={catalog.vehicles}
          search={(row) => `${row.label} ${row.vin}`}
          columns={[
            {
              key: "label",
              header: "Véhicule",
              cell: (row) => (
                <div>
                  <p className="font-semibold text-slate-900">{row.label}</p>
                  <p className="font-mono text-xs text-slate-400">{row.vin}</p>
                </div>
              ),
            },
            {
              key: "status",
              header: "Statut",
              cell: (row) => <OpsBadge tone={row.status === "IN_STOCK" ? "good" : row.status === "SOLD" ? "info" : "warn"}>{STATUS[row.status] || row.status}</OpsBadge>,
            },
            { key: "purchase", header: "Achat", className: "text-right tabular-nums", cell: (row) => formatTnd(row.purchaseMillimes) },
            {
              key: "charges",
              header: "Frais",
              hideOnMobile: true,
              cell: (row) =>
                row.charges.length ? (
                  <ul className="space-y-0.5 text-xs text-slate-600">
                    {row.charges.map((charge) => (
                      <li key={charge.id}>
                        {charge.label} · {formatTnd(charge.amountMillimes)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-xs text-slate-400">—</span>
                ),
            },
            { key: "cost", header: "Revient", className: "text-right", cell: (row) => <span className="font-semibold tabular-nums">{formatTnd(costOf(row))}</span> },
            {
              key: "actions",
              header: "",
              className: "text-right",
              cell: (row) =>
                row.status === "IN_STOCK" && ctx.canSell ? (
                  <div className="flex justify-end gap-1.5">
                    <OpsDrawer label="Frais" size="sm" variant="secondary" title={`Ajouter un frais · ${row.label}`}>
                      <OpsForm action={chargeAction} submit="Ajouter le frais">
                        <input type="hidden" name="vehicleId" value={row.id} />
                        <FieldGrid>
                          <Field label="Libellé">
                            <input name="label" required className={fieldClass} />
                          </Field>
                          <Field label="Montant (TND)">
                            <input name="amount" required inputMode="decimal" className={fieldClass} />
                          </Field>
                        </FieldGrid>
                      </OpsForm>
                    </OpsDrawer>
                    <OpsDrawer label="Vendre" size="sm" icon="none" title={`Vendre ${row.label}`} description={`Prix de revient : ${formatTnd(costOf(row))}`}>
                      <OpsForm action={vehicleSaleAction} submit="Enregistrer la vente">
                        <input type="hidden" name="vehicleId" value={row.id} />
                        <FieldGrid>
                          <Field label="Prix HT (TND)">
                            <input name="price" required inputMode="decimal" className={fieldClass} />
                          </Field>
                          <Field label="Encaissé maintenant (TND)">
                            <input name="paid" inputMode="decimal" className={fieldClass} />
                          </Field>
                        </FieldGrid>
                        <Field label="Client">
                          <select name="customerId" className={fieldClass}>
                            <option value="">Sans client</option>
                            {catalog.customers.map((customer) => (
                              <option key={customer.id} value={customer.id}>
                                {customer.name}
                              </option>
                            ))}
                          </select>
                        </Field>
                      </OpsForm>
                    </OpsDrawer>
                  </div>
                ) : null,
            },
          ]}
        />
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
