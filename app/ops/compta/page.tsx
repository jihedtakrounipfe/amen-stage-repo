import { IfPage } from "@/app/ops/_components/if-page"
import { guardPage } from "@/lib/ops/guard"
import { prisma } from "@/lib/prisma"
import { ACTIVITIES } from "@/lib/ops/activities"
import { headers } from "next/headers"
import { Download } from "lucide-react"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing, loadExpenses, loadLedger } from "@/lib/ops/queries"
import { formatTnd } from "@/lib/ops/money"
import { activityTitle, expenseCategory } from "@/lib/ops/labels"
import { tnMonthKey } from "@/lib/ops/live"
import { OpsMissing } from "../_components/shell"
import { Field, FieldGrid, OpsForm, fieldClass } from "../_components/form"
import { OpsDrawer } from "../_components/drawer"
import { OpsDataTable } from "../_components/data-table"
import { OpsBadge, OpsLinkButton, OpsPageHeader, OpsStatStrip, OpsTabs, buttonClass } from "../_components/ui"
import { OpsDangerSubmit } from "../_components/row-actions"
import { deleteExpenseAction, expenseAction } from "@/app/actions/ops"
import { SearchSelect } from "../_components/search-select"
import { loadWithholdingRules } from "@/lib/ops/withholding-store"
import { formatRateBp } from "@/lib/ops/withholding"

function shiftMonth(month: string, delta: number) {
  const [year, mon] = month.split("-").map(Number)
  const date = new Date(Date.UTC(year, mon - 1 + delta, 1))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`
}

function monthName(month: string) {
  return new Date(`${month}-15T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })
}

export default async function AccountingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await guardPage("/compta")
  const ctx = await getOpsContext()
  if (!ctx.canFinance) {
    return <p className="text-sm text-slate-600">La comptabilité et la marge nette sont réservées à la direction et au comptable.</p>
  }
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  const sp = await searchParams
  const current = tnMonthKey()
  const month = /^\d{4}-\d{2}$/.test(sp.mois || "") ? sp.mois! : current
  const tab = sp.vue === "journal" ? "journal" : "frais"
  try {
    const [lines, expenses, vans, suppliers, rules] = await Promise.all([
      loadLedger(month),
      loadExpenses(month),
      prisma.opsLocation.findMany({ where: { kind: "VAN", active: true }, select: { id: true, name: true, plate: true }, orderBy: { name: "asc" } }),
      prisma.opsSupplier.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
      loadWithholdingRules(),
    ])
    const rasRules = rules.filter((rule) => rule.scope === "ACHAT" && rule.active)
    const debit = lines.reduce((sum, line) => sum + line.debitMillimes, 0)
    const credit = lines.reduce((sum, line) => sum + line.creditMillimes, 0)
    const opex = expenses.reduce((sum, row) => sum + row.amountMillimes, 0)
    const link = (patch: { mois?: string; vue?: string }) => {
      const params = new URLSearchParams()
      const m = patch.mois ?? month
      const v = patch.vue ?? tab
      if (m !== current) params.set("mois", m)
      if (v !== "frais") params.set("vue", v)
      const qs = params.toString()
      return `${href("/compta")}${qs ? `?${qs}` : ""}`
    }

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="file"
          eyebrow="Comptabilité"
          title="Comptabilité"
          description="Charges du mois (elles entrent dans la marge nette) et journal des écritures."
          actions={
            <>
              <a href={`/api/ops/export?kind=ledger&month=${month}`} className={buttonClass("secondary")}>
                <Download className="h-4 w-4" /> Journal CSV
              </a>
              <IfPage path="/fiscal"><OpsLinkButton href={href("/fiscal")}>TVA & fiscalité</OpsLinkButton></IfPage>
              <OpsDrawer
                label="Nouvelle charge"
                title="Enregistrer une charge"
                description="Loyer, carburant, téléphone… Elle réduit la marge nette du mois. Avec un fournisseur (propriétaire, avocat, station…), elle devient aussi une facture à payer dans Échéances, avec sa retenue à la source et son certificat."
              >
                <OpsForm action={expenseAction} submit="Enregistrer la charge">
                  <Field label="Libellé">
                    <input name="label" required className={fieldClass} placeholder="Loyer dépôt novembre" />
                  </Field>
                  <FieldGrid>
                    <Field label="Catégorie">
                      <select name="category" className={fieldClass}>
                        <option value="RENT">Loyer</option>
                        <option value="FUEL">Carburant</option>
                        <option value="TOLL">Péage</option>
                        <option value="MAINTENANCE">Entretien véhicule</option>
                        <option value="VEHICLE_PAPERS">Papiers voiture (assurance, visite, vignette)</option>
                        <option value="TELECOM">Téléphone</option>
                        <option value="TRANSPORT">Transport</option>
                        <option value="SUPPLIES">Fournitures</option>
                        <option value="MARKETING">Marketing</option>
                        <option value="PAYROLL_EXTRA">Paie complémentaire</option>
                        <option value="OTHER">Autre</option>
                      </select>
                    </Field>
                    <Field label="Montant HT (TND)">
                      <input name="amount" required inputMode="decimal" className={fieldClass} />
                    </Field>
                    <Field label="TVA déductible (TND)" hint="Celle de la facture du fournisseur ; 0 si pas de facture">
                      <input name="vat" inputMode="decimal" defaultValue="0" className={fieldClass} />
                    </Field>
                    <Field label="Affectation">
                      <select name="activity" className={fieldClass}>
                        <option value="">Toute la société</option>
                        {ACTIVITIES.map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Mois">
                      <input name="month" type="month" defaultValue={month} className={fieldClass} />
                    </Field>
                    <Field label="Voiture (frais de voiture)" hint="Carburant, papiers, entretien : réparti entre ses vendeurs selon leurs ventes">
                      <select name="locationId" className={fieldClass} defaultValue="">
                        <option value="">Aucune</option>
                        {vans.map((van) => (
                          <option key={van.id} value={van.id}>
                            {van.name}
                            {van.plate ? ` · ${van.plate}` : ""}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </FieldGrid>
                  <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Facture du fournisseur (facultatif)</p>
                  <Field label="Fournisseur" hint="Vide : charge simple, sans facture à payer ni retenue">
                    <SearchSelect name="supplierId" options={suppliers.map((supplier) => ({ value: supplier.id, label: supplier.name }))} defaultValue="" emptyLabel="Sans fournisseur" />
                  </Field>
                  <FieldGrid>
                    <Field label="Retenue à la source" hint="Loyer 10 %, honoraires… appliquée dès le seuil du barème">
                      <select name="rasCode" defaultValue="" className={fieldClass}>
                        <option value="">Selon la catégorie (loyer) ou le fournisseur</option>
                        {rasRules.map((rule) => (
                          <option key={rule.code} value={rule.code}>
                            {rule.label} — {formatRateBp(rule.rateBp)}
                            {rule.thresholdMillimes > 0 ? ` dès ${Math.round(rule.thresholdMillimes / 1000)} TND TTC` : ""}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="N° de facture">
                      <input name="invoiceRef" className={fieldClass} />
                    </Field>
                    <Field label="Échéance" hint="Vide : selon le délai du fournisseur">
                      <input name="dueDate" type="date" className={fieldClass} />
                    </Field>
                    <Field label="Timbre fiscal">
                      <select name="timbre" defaultValue="0" className={fieldClass}>
                        <option value="0">Non</option>
                        <option value="1">Oui (+1 TND)</option>
                      </select>
                    </Field>
                  </FieldGrid>
                </OpsForm>
              </OpsDrawer>
            </>
          }
        />

        <OpsTabs
          tabs={[-1, 0, 1].map((delta) => {
            const value = shiftMonth(current, delta)
            return { href: link({ mois: value }), label: monthName(value), active: month === value }
          })}
        />

        <OpsStatStrip
          items={[
            { label: "Charges du mois", value: formatTnd(opex), hint: `${expenses.length} ligne(s)`, icon: "receipt", tone: "rose" },
            { label: "Total débit", value: formatTnd(debit), hint: `${lines.length} écriture(s)`, icon: "file", tone: "violet" },
            { label: "Total crédit", value: formatTnd(credit), icon: "file", tone: "sky" },
            {
              label: "Équilibre",
              value: debit === credit ? "Équilibré" : formatTnd(Math.abs(debit - credit)),
              hint: debit === credit ? "Débit = crédit" : "Écart à vérifier",
              icon: debit === credit ? "check" : "alert",
              tone: debit === credit ? "emerald" : "rose",
            },
          ]}
        />

        <OpsTabs
          tabs={[
            { href: link({ vue: "frais" }), label: "Charges", active: tab === "frais", count: expenses.length },
            { href: link({ vue: "journal" }), label: "Journal", active: tab === "journal", count: lines.length },
          ]}
        />

        {tab === "frais" ? (
          <OpsDataTable
            title="Charges de structure"
            description="Loyer, carburant, marketing… Elles entrent dans la marge nette, pas dans la marge brute."
            empty="Aucune charge ce mois. Utilisez « Nouvelle charge »."
            rows={expenses}
            search={(row) => `${row.label} ${expenseCategory(row.category)}`}
            columns={[
              { key: "label", header: "Libellé", cell: (row) => <span className="font-semibold text-slate-900">{row.label}</span> },
              { key: "category", header: "Catégorie", cell: (row) => <OpsBadge>{expenseCategory(row.category)}</OpsBadge> },
              { key: "activity", header: "Affectation", cell: (row) => (row.activity ? activityTitle(row.activity) : "Société") },
              { key: "amount", header: "Montant", className: "text-right", cell: (row) => <span className="font-semibold tabular-nums">{formatTnd(row.amountMillimes)}</span> },
              {
                key: "actions",
                header: "",
                className: "text-right",
                cell: (row) => (
                  <div className="flex justify-end">
                    <OpsDangerSubmit action={deleteExpenseAction} id={row.id} label="Supprimer" confirm={`Supprimer « ${row.label} » ?`} />
                  </div>
                ),
              },
            ]}
          />
        ) : (
          <OpsDataTable
            title="Écritures du mois"
            description="Plan simplifié : 707 / 706 ventes, 4367 TVA, 4341 timbre, 411 clients, 541 caisse, 607 achats."
            empty="Aucune écriture ce mois."
            rows={lines}
            search={(row) => `${row.account} ${row.label}`}
            columns={[
              { key: "account", header: "Compte", cell: (row) => <span className="font-mono text-sm font-semibold text-slate-900">{row.account}</span> },
              { key: "label", header: "Libellé", cell: (row) => row.label },
              { key: "activity", header: "Activité", cell: (row) => (row.activity ? <OpsBadge>{activityTitle(row.activity)}</OpsBadge> : "—") },
              { key: "debit", header: "Débit", className: "text-right tabular-nums", cell: (row) => (row.debitMillimes ? formatTnd(row.debitMillimes) : "") },
              { key: "credit", header: "Crédit", className: "text-right tabular-nums", cell: (row) => (row.creditMillimes ? formatTnd(row.creditMillimes) : "") },
            ]}
          />
        )}
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
