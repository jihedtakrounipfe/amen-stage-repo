import { guardPage } from "@/lib/ops/guard"
import { headers } from "next/headers"
import { Download } from "lucide-react"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing } from "@/lib/ops/queries"
import { getOpsSettings } from "@/lib/ops/service"
import { loadVatBalance } from "@/lib/ops/vat-balance"
import { formatTnd } from "@/lib/ops/money"
import { saleChannel } from "@/lib/ops/labels"
import { tnMonthKey } from "@/lib/ops/live"
import { prisma } from "@/lib/prisma"
import { OpsMissing } from "../_components/shell"
import { Field, FieldGrid, OpsForm, fieldClass } from "../_components/form"
import { OpsBadge, OpsCard, OpsPageHeader, OpsPanel, OpsStatStrip, OpsTabs, buttonClass } from "../_components/ui"
import { OpsDataTable } from "../_components/data-table"
import { prepareFiscalMonthAction, saveLegalIdentityAction, savePayrollConfigAction, saveVatOpeningAction, withholdingRuleAction } from "@/app/actions/ops"
import Link from "next/link"
import { loadWithholdingRules } from "@/lib/ops/withholding-store"
import { formatRateBp } from "@/lib/ops/withholding"
import { tnMonthRange } from "@/lib/ops/live"
import { OpsDrawer } from "../_components/drawer"

const EVENT_LABEL: Record<string, string> = {
  EL_FATOORA: "El Fatoora (factures électroniques)",
  TEJ: "TEJ (retenues à la source)",
  TVA_DECLARE: "Déclaration TVA",
  CNSS_DECLARE: "Déclaration CNSS",
}
const EVENT_STATUS: Record<string, string> = { DRAFT: "Brouillon", READY: "Prêt", SENT: "Envoyé", ERROR: "Erreur" }

export default async function FiscalPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await guardPage("/fiscal")
  const ctx = await getOpsContext()
  if (!ctx.canFinance && !ctx.canSettings) {
    return <p className="text-sm text-slate-600">Réservé à la finance et à la direction.</p>
  }
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  const sp = await searchParams
  const tab = sp.vue === "parametres" ? "parametres" : sp.vue === "declarations" ? "declarations" : sp.vue === "retenues" ? "retenues" : "tva"
  try {
    const month = tnMonthKey()
    // Retenues : mois choisi (par défaut le mois en cours).
    const rasMonth = /^\d{4}-\d{2}$/.test(sp.mois || "") ? (sp.mois as string) : month
    const rasRange = tnMonthRange(rasMonth)
    const [settings, events, vat, rasRules, rasPaid, rasSuffered, missingCertificates] = await Promise.all([
      getOpsSettings(),
      prisma.opsFiscalEvent.findMany({ where: { month }, orderBy: { createdAt: "desc" }, take: 40 }),
      loadVatBalance(rasMonth),
      loadWithholdingRules(),
      tab === "retenues"
        ? prisma.opsSupplierPayment.findMany({
            where: { rasMillimes: { gt: 0 }, paidAt: { gte: rasRange.from, lt: rasRange.to } },
            include: { purchase: { include: { supplier: true } } },
            orderBy: { paidAt: "asc" },
          })
        : Promise.resolve([]),
      tab === "retenues"
        ? prisma.opsPayment.findMany({
            where: { method: "WITHHOLDING", paidAt: { gte: rasRange.from, lt: rasRange.to } },
            include: { document: { include: { customer: true } } },
            orderBy: { paidAt: "asc" },
          })
        : Promise.resolve([]),
      tab === "retenues"
        ? prisma.opsPayment.findMany({
            where: { method: "WITHHOLDING", OR: [{ reference: null }, { reference: "" }] },
            include: { document: { include: { customer: true } } },
            orderBy: { paidAt: "asc" },
            take: 50,
          })
        : Promise.resolve([]),
    ])
    const rasTotal = rasPaid.reduce((sum, row) => sum + row.rasMillimes, 0)
    const sufferedTotal = rasSuffered.reduce((sum, row) => sum + row.amountMillimes, 0)
    const rasByRate = [...rasPaid.reduce((map, row) => {
      const key = `${row.purchase.rasCode || "MARCHANDISES"}|${row.purchase.rasBp}`
      const current = map.get(key) ?? { code: row.purchase.rasCode || "MARCHANDISES", rateBp: row.purchase.rasBp, gross: 0, ras: 0, count: 0 }
      current.gross += row.amountMillimes + row.rasMillimes
      current.ras += row.rasMillimes
      current.count += 1
      map.set(key, current)
      return map
    }, new Map<string, { code: string; rateBp: number; gross: number; ras: number; count: number }>()).values()]
    const ruleLabel = (code: string) => rasRules.find((rule) => rule.code === code)?.label || code
    const shiftMonth = (value: string, delta: number) => {
      const [year, mon] = value.split("-").map(Number)
      const date = new Date(Date.UTC(year, mon - 1 + delta, 1))
      return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`
    }
    const monthName = (value: string) => new Date(`${value}-15T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })
    const payroll = (settings.payrollConfig || {}) as Record<string, unknown>
    const tabHref = (value: string) => `${href("/fiscal")}${value === "tva" ? "" : `?vue=${value}`}`
    const monthLabel = new Date(`${month}-15T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="file"
          eyebrow="Conformité Tunisie"
          title="TVA & fiscalité"
          description={`TVA du mois prête pour la déclaration (par taux, avoirs déduits, crédit reporté), retenues à la source, exports pour le comptable et mentions légales.`}
        />

        <OpsStatStrip
          items={[
            { label: "TVA collectée", value: formatTnd(vat.collected), hint: `${monthName(rasMonth)} · ${vat.salesCount} pièce(s), avoirs déduits`, icon: "receipt", tone: "violet" },
            { label: "TVA déductible", value: formatTnd(vat.deductible), hint: `${vat.purchaseCount} achat(s) + charges`, icon: "cart", tone: "sky" },
            { label: "Crédit reporté", value: formatTnd(vat.creditIn), hint: "Du mois précédent", icon: "piggy", tone: "slate" },
            vat.due > 0
              ? { label: "TVA à payer", value: formatTnd(vat.due), hint: "Indicatif, à valider par le comptable", icon: "bank", tone: "amber" }
              : { label: "Crédit à reporter", value: formatTnd(vat.creditOut), hint: "Sur le mois suivant", icon: "bank", tone: "emerald" },
          ]}
        />

        <OpsTabs
          tabs={[
            { href: tabHref("tva"), label: "TVA du mois", active: tab === "tva" },
            { href: tabHref("retenues"), label: "Retenues à la source", active: tab === "retenues" },
            { href: tabHref("declarations"), label: "Déclarations & exports", active: tab === "declarations", count: events.length },
            { href: tabHref("parametres"), label: "Mentions légales & paie", active: tab === "parametres" },
          ]}
        />

        {tab === "tva" ? (
          <div className="space-y-6">
            <OpsTabs
              tabs={[-3, -2, -1, 0].map((delta) => shiftMonth(month, delta)).map((value) => ({
                href: `${href("/fiscal")}${value === month ? "" : `?mois=${value}`}`,
                label: monthName(value),
                active: value === rasMonth,
              }))}
            />

            <OpsCard className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="text-[15px] font-semibold text-slate-900">Récapitulatif pour la déclaration — {monthName(rasMonth)}</h2>
                  <p className="text-xs text-slate-500">Dans l’ordre de la déclaration mensuelle. À recopier ou à transmettre au comptable.</p>
                </div>
                <a href={`/api/ops/export?kind=tva&month=${rasMonth}`} className={buttonClass("secondary", "sm")}>
                  <Download className="h-4 w-4" /> CSV
                </a>
              </div>
              <table className="w-full text-sm">
                <tbody className="divide-y divide-slate-100">
                  {vat.byRate.map((row) => (
                    <tr key={row.rateBp}>
                      <td className="px-5 py-2.5 text-slate-600">
                        {row.rateBp === 0 ? "Chiffre d’affaires exonéré / taux 0" : `Chiffre d’affaires taxable à ${(row.rateBp / 100).toLocaleString("fr-FR")} %`}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-500">base {formatTnd(row.baseMillimes)}</td>
                      <td className="px-5 py-2.5 text-right font-medium tabular-nums">{formatTnd(row.vatMillimes)}</td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50/70">
                    <td className="px-5 py-2.5 font-semibold">TVA collectée</td>
                    <td />
                    <td className="px-5 py-2.5 text-right font-bold tabular-nums">{formatTnd(vat.collected)}</td>
                  </tr>
                  <tr>
                    <td className="px-5 py-2.5 text-slate-600">TVA déductible — achats locaux</td>
                    <td />
                    <td className="px-5 py-2.5 text-right tabular-nums">{formatTnd(vat.deductibleDetail.purchasesLocal)}</td>
                  </tr>
                  <tr>
                    <td className="px-5 py-2.5 text-slate-600">TVA déductible — importations</td>
                    <td />
                    <td className="px-5 py-2.5 text-right tabular-nums">{formatTnd(vat.deductibleDetail.imports)}</td>
                  </tr>
                  <tr>
                    <td className="px-5 py-2.5 text-slate-600">TVA déductible — charges et services</td>
                    <td />
                    <td className="px-5 py-2.5 text-right tabular-nums">{formatTnd(vat.deductibleDetail.expenses)}</td>
                  </tr>
                  <tr>
                    <td className="px-5 py-2.5 text-slate-600">Crédit de TVA reporté du mois précédent</td>
                    <td />
                    <td className="px-5 py-2.5 text-right tabular-nums">{formatTnd(vat.creditIn)}</td>
                  </tr>
                  <tr className="bg-violet-50/70">
                    <td className="px-5 py-3 font-semibold text-slate-900">{vat.due > 0 ? "TVA à payer" : "Crédit de TVA à reporter"}</td>
                    <td />
                    <td className="px-5 py-3 text-right text-lg font-bold tabular-nums text-slate-900">{formatTnd(vat.due > 0 ? vat.due : vat.creditOut)}</td>
                  </tr>
                  <tr>
                    <td className="px-5 py-2.5 text-slate-600">Droit de timbre sur factures (à déclarer)</td>
                    <td />
                    <td className="px-5 py-2.5 text-right tabular-nums">{formatTnd(vat.timbre)}</td>
                  </tr>
                </tbody>
              </table>
              <p className="border-t border-slate-100 px-5 py-3 text-xs leading-5 text-slate-500">
                Les marchandises sont comptées à la livraison (BL) ; la facture établie depuis un BL n’ajoute que son timbre. Les avoirs sont déduits.
                Chiffres indicatifs à faire valider par votre expert-comptable avant dépôt.
              </p>
            </OpsCard>

            <div className="grid gap-6 lg:grid-cols-2">
              <OpsDataTable
                title="Par canal"
                empty="Aucune vente ce mois."
                searchable={false}
                rows={vat.byChannel.map((row) => ({ ...row, id: row.channel }))}
                columns={[
                  { key: "c", header: "Canal", cell: (row) => <span className="font-semibold text-slate-900">{row.channel === "AVOIR" ? "Avoirs (retours)" : saleChannel(row.channel)}</span> },
                  { key: "n", header: "Pièces", className: "text-right tabular-nums", cell: (row) => row.count },
                  { key: "ht", header: "HT", className: "text-right tabular-nums", cell: (row) => formatTnd(row.ht) },
                  { key: "vat", header: "TVA", className: "text-right", cell: (row) => <span className="font-semibold tabular-nums">{formatTnd(row.vat)}</span> },
                ]}
              />
              <OpsPanel title="Registres du mois" icon="file" description="Liste des pièces avec leur TVA, pour le comptable.">
                <div className="grid gap-2 sm:grid-cols-2">
                  <a href={`/api/ops/export?kind=registre-ventes&month=${rasMonth}`} className={buttonClass("secondary")}>
                    <Download className="h-4 w-4" /> Ventes ({vat.salesRegister.length})
                  </a>
                  <a href={`/api/ops/export?kind=registre-achats&month=${rasMonth}`} className={buttonClass("secondary")}>
                    <Download className="h-4 w-4" /> Achats et charges ({vat.purchaseRegister.length + vat.expenseRegister.length})
                  </a>
                </div>
                {vat.purchaseRegister.some((row) => !row.supplier.taxId) ? (
                  <p className="mt-3 text-xs text-rose-600">
                    {vat.purchaseRegister.filter((row) => !row.supplier.taxId).length} achat(s) chez un fournisseur sans matricule fiscal : TVA déductible à justifier.
                  </p>
                ) : null}
              </OpsPanel>
            </div>
          </div>
        ) : null}

        {tab === "retenues" ? (
          <div className="space-y-6">
            <OpsTabs
              tabs={[shiftMonth(month, -2), shiftMonth(month, -1), month].map((value) => ({
                href: `${href("/fiscal")}?vue=retenues${value === month ? "" : `&mois=${value}`}`,
                label: monthName(value),
                active: value === rasMonth,
              }))}
            />
            <OpsStatStrip
              items={[
                { label: "Retenues à reverser", value: formatTnd(rasTotal), hint: `${rasPaid.length} règlement(s) fournisseurs · ${monthName(rasMonth)}`, icon: "bank", tone: "amber" },
                { label: "Retenues subies", value: formatTnd(sufferedTotal), hint: `${rasSuffered.length} sur nos factures · à imputer sur l’impôt`, icon: "receipt", tone: "emerald" },
                {
                  label: "Certificats à réclamer",
                  value: String(missingCertificates.length),
                  hint: missingCertificates.length ? "Retenues subies sans n° de certificat" : "Tous reçus",
                  icon: "alert",
                  tone: missingCertificates.length ? "rose" : "slate",
                },
              ]}
            />

            <OpsDataTable
              title="Déclaration du mois — retenues opérées"
              description="Par nature et par taux : les montants à reverser avec la déclaration mensuelle."
              empty="Aucune retenue opérée ce mois."
              searchable={false}
              rows={rasByRate.map((row) => ({ ...row, id: `${row.code}-${row.rateBp}` }))}
              actions={
                <a href={`/api/ops/export?kind=ras&month=${rasMonth}`} className={buttonClass("secondary")}>
                  <Download className="h-4 w-4" /> Export CSV
                </a>
              }
              columns={[
                { key: "n", header: "Nature", cell: (row) => <span className="font-semibold text-slate-900">{ruleLabel(row.code)}</span> },
                { key: "t", header: "Taux", className: "text-right tabular-nums", cell: (row) => formatRateBp(row.rateBp) },
                { key: "c", header: "Règlements", className: "text-right tabular-nums", cell: (row) => row.count },
                { key: "g", header: "Montant brut", className: "text-right tabular-nums", cell: (row) => formatTnd(row.gross) },
                { key: "r", header: "Retenue", className: "text-right", cell: (row) => <span className="font-semibold tabular-nums">{formatTnd(row.ras)}</span> },
              ]}
            />

            <OpsDataTable
              title="Certificats remis aux fournisseurs"
              empty="Aucun certificat ce mois."
              rows={rasPaid}
              search={(row) => `${row.purchase.supplier.name} ${row.purchase.supplier.taxId || ""} ${row.rasCertificate || ""} ${row.purchase.invoiceRef || ""}`}
              columns={[
                {
                  key: "s",
                  header: "Fournisseur",
                  cell: (row) => (
                    <div>
                      <p className="font-semibold text-slate-900">{row.purchase.supplier.name}</p>
                      <p className={`text-xs ${row.purchase.supplier.taxId ? "text-slate-500" : "text-rose-600"}`}>{row.purchase.supplier.taxId || "Matricule fiscal manquant"}</p>
                    </div>
                  ),
                },
                { key: "d", header: "Date", cell: (row) => row.paidAt.toLocaleDateString("fr-FR", { timeZone: "Africa/Tunis" }) },
                { key: "p", header: "Pièce", hideOnMobile: true, cell: (row) => row.purchase.invoiceRef || row.purchase.number },
                { key: "r", header: "Retenue", className: "text-right tabular-nums", cell: (row) => `${formatTnd(row.rasMillimes)} · ${formatRateBp(row.purchase.rasBp)}` },
                {
                  key: "actions",
                  header: "",
                  className: "text-right",
                  cell: (row) => (
                    <Link href={`${href("/fiscal")}/retenue/${row.id}`} className={buttonClass("secondary", "sm")}>
                      Certificat {row.rasCertificate || ""}
                    </Link>
                  ),
                },
              ]}
            />

            <div className="grid gap-6 lg:grid-cols-2">
              <OpsPanel title="Retenues subies (nos ventes)" icon="receipt" tone="emerald" description={`${monthName(rasMonth)} · crédit d’impôt imputable sur les acomptes et l’impôt.`} flush>
                {rasSuffered.length ? (
                  <ul className="divide-y divide-slate-100 border-t border-slate-100">
                    {rasSuffered.map((row) => (
                      <li key={row.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">{row.document.customer?.name || "Client"}</p>
                          <p className="text-xs text-slate-500">
                            {row.document.number} · {row.reference ? `certificat ${row.reference}` : <span className="text-rose-600">certificat à réclamer</span>}
                          </p>
                        </div>
                        <span className="font-semibold tabular-nums">{formatTnd(row.amountMillimes)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-5 pb-6 text-sm text-slate-500">Aucune retenue subie ce mois.</p>
                )}
              </OpsPanel>
              <OpsPanel title="Certificats à réclamer" icon="alert" tone="rose" description="Retenues enregistrées sans n° de certificat (tous mois)." flush>
                {missingCertificates.length ? (
                  <ul className="divide-y divide-slate-100 border-t border-slate-100">
                    {missingCertificates.map((row) => (
                      <li key={row.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">{row.document.customer?.name || "Client"}</p>
                          <p className="text-xs text-slate-500">
                            {row.document.number} · {row.paidAt.toLocaleDateString("fr-FR", { timeZone: "Africa/Tunis" })}
                            {row.document.customer?.phone ? ` · ${row.document.customer.phone}` : ""}
                          </p>
                        </div>
                        <span className="font-semibold tabular-nums">{formatTnd(row.amountMillimes)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-5 pb-6 text-sm text-slate-500">Rien à réclamer.</p>
                )}
              </OpsPanel>
            </div>

            <OpsDataTable
              title="Barème de retenue à la source"
              description="Taux, seuils et bases appliqués aux nouvelles pièces. Les pièces déjà saisies gardent leur taux. À valider avec votre expert-comptable à chaque loi de finances."
              empty="Aucune ligne."
              searchable={false}
              rows={rasRules.map((rule) => ({ ...rule, id: rule.code }))}
              actions={
                <OpsDrawer label="Ajouter une nature" variant="secondary" title="Nouvelle nature de retenue">
                  <OpsForm action={withholdingRuleAction} submit="Ajouter">
                    <Field label="Libellé">
                      <input name="label" required className={fieldClass} placeholder="Commissions aux intermédiaires" />
                    </Field>
                    <FieldGrid>
                      <Field label="Taux (%)">
                        <input name="rate" required inputMode="decimal" className={fieldClass} />
                      </Field>
                      <Field label="Seuil (TND TTC)" hint="0 = toujours">
                        <input name="threshold" inputMode="decimal" defaultValue="0" className={fieldClass} />
                      </Field>
                      <Field label="Base">
                        <select name="base" className={fieldClass} defaultValue="TTC">
                          <option value="TTC">Montant TTC</option>
                          <option value="HT">Montant HT</option>
                        </select>
                      </Field>
                      <Field label="Côté">
                        <select name="scope" className={fieldClass} defaultValue="ACHAT">
                          <option value="ACHAT">Achats et charges (retenue opérée)</option>
                          <option value="VENTE">Ventes (retenue subie)</option>
                        </select>
                      </Field>
                    </FieldGrid>
                  </OpsForm>
                </OpsDrawer>
              }
              columns={[
                {
                  key: "l",
                  header: "Nature",
                  cell: (rule) => (
                    <div>
                      <p className="font-semibold text-slate-900">{rule.label}</p>
                      <p className="text-xs text-slate-500">{rule.scope === "VENTE" ? "Ventes · retenue subie" : "Achats · retenue opérée"}{rule.note ? ` · ${rule.note}` : ""}</p>
                    </div>
                  ),
                },
                { key: "t", header: "Taux", className: "text-right tabular-nums", cell: (rule) => formatRateBp(rule.rateBp) },
                { key: "s", header: "Seuil", className: "text-right tabular-nums", cell: (rule) => (rule.thresholdMillimes ? `${formatTnd(rule.thresholdMillimes)} TTC` : "Toujours") },
                { key: "b", header: "Base", hideOnMobile: true, cell: (rule) => rule.base },
                { key: "a", header: "Statut", cell: (rule) => <OpsBadge tone={rule.active ? "good" : "neutral"}>{rule.active ? "Actif" : "Désactivé"}</OpsBadge> },
                {
                  key: "actions",
                  header: "",
                  className: "text-right",
                  cell: (rule) => (
                    <OpsDrawer label="Modifier" size="sm" variant="secondary" icon="none" title={rule.label}>
                      <OpsForm action={withholdingRuleAction} submit="Enregistrer">
                        <input type="hidden" name="code" value={rule.code} />
                        <input type="hidden" name="scope" value={rule.scope} />
                        <Field label="Libellé">
                          <input name="label" required defaultValue={rule.label} className={fieldClass} />
                        </Field>
                        <FieldGrid>
                          <Field label="Taux (%)">
                            <input name="rate" required inputMode="decimal" defaultValue={String(rule.rateBp / 100)} className={fieldClass} />
                          </Field>
                          <Field label="Seuil (TND TTC)" hint="0 = toujours">
                            <input name="threshold" inputMode="decimal" defaultValue={String(rule.thresholdMillimes / 1000)} className={fieldClass} />
                          </Field>
                          <Field label="Base">
                            <select name="base" defaultValue={rule.base} className={fieldClass}>
                              <option value="TTC">Montant TTC</option>
                              <option value="HT">Montant HT</option>
                            </select>
                          </Field>
                          <Field label="Statut">
                            <select name="active" defaultValue={rule.active ? "1" : "0"} className={fieldClass}>
                              <option value="1">Actif</option>
                              <option value="0">Désactivé</option>
                            </select>
                          </Field>
                        </FieldGrid>
                        <Field label="Note">
                          <input name="note" defaultValue={rule.note || ""} className={fieldClass} />
                        </Field>
                      </OpsForm>
                    </OpsDrawer>
                  ),
                },
              ]}
            />
          </div>
        ) : null}

        {tab === "declarations" ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <OpsPanel title="Exports pour le comptable" icon="file" description={`Fichiers CSV de ${monthLabel}.`}>
              <div className="grid grid-cols-2 gap-2">
                {[
                  ["ledger", "Journal"],
                  ["tva", "TVA"],
                  ["payslips", "Paie"],
                  ["expenses", "Charges"],
                ].map(([kind, label]) => (
                  <a key={kind} href={`/api/ops/export?kind=${kind}&month=${month}`} className={buttonClass("secondary")}>
                    <Download className="h-4 w-4" /> {label}
                  </a>
                ))}
              </div>
            </OpsPanel>
            <OpsPanel title="Préparer le mois fiscal" icon="calendar" tone="amber" description="Crée les brouillons El Fatoora, TEJ et déclaration TVA à partir des ventes du mois.">
              <OpsForm action={prepareFiscalMonthAction} submit={`Préparer ${monthLabel}`}>
                <input type="hidden" name="month" value={month} />
              </OpsForm>
            </OpsPanel>
            <div className="lg:col-span-2">
              <OpsCard>
                <h2 className="px-5 pt-5 text-[15px] font-semibold text-slate-900">File des déclarations</h2>
                <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                  {events.length === 0 ? <li className="px-5 py-6 text-sm text-slate-500">Aucune déclaration préparée. Lancez la préparation du mois.</li> : null}
                  {events.map((event) => (
                    <li key={event.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
                      <div>
                        <p className="font-semibold text-slate-900">{EVENT_LABEL[event.kind] || event.kind}</p>
                        <p className="text-xs text-slate-500">{event.externalRef || "Pas encore de référence"}</p>
                        {event.error ? <p className="mt-1 text-xs text-rose-600">{event.error}</p> : null}
                      </div>
                      <OpsBadge tone={event.status === "READY" || event.status === "SENT" ? "good" : event.status === "ERROR" ? "danger" : "neutral"}>
                        {EVENT_STATUS[event.status] || event.status}
                      </OpsBadge>
                    </li>
                  ))}
                </ul>
              </OpsCard>
            </div>
          </div>
        ) : null}

        {tab === "parametres" ? (
          <div className="grid gap-6 xl:grid-cols-2">
            <OpsPanel title="Crédit de TVA de départ" icon="piggy" description="Le crédit indiqué sur votre dernière déclaration avant l’application. Il est ensuite reporté automatiquement de mois en mois.">
              <OpsForm action={saveVatOpeningAction} submit="Enregistrer" resetOnSuccess={false}>
                <FieldGrid>
                  <Field label="À partir du mois">
                    <input name="month" type="month" defaultValue={settings.vatCreditOpeningMonth || month} className={fieldClass} />
                  </Field>
                  <Field label="Crédit reporté (TND)">
                    <input name="amount" inputMode="decimal" defaultValue={((settings.vatCreditOpeningMillimes ?? 0) / 1000).toFixed(3)} className={fieldClass} />
                  </Field>
                </FieldGrid>
              </OpsForm>
            </OpsPanel>
            <OpsPanel title="Mentions légales des factures" icon="file" description="Elles apparaissent sur les factures A4.">
              <OpsForm action={saveLegalIdentityAction} submit="Enregistrer" resetOnSuccess={false}>
                <Field label="Raison sociale">
                  <input name="legalName" defaultValue={settings.legalName} className={fieldClass} />
                </Field>
                <FieldGrid>
                  <Field label="Adresse">
                    <input name="legalAddress" defaultValue={settings.legalAddress || ""} className={fieldClass} />
                  </Field>
                  <Field label="Ville">
                    <input name="legalCity" defaultValue={settings.legalCity || ""} className={fieldClass} />
                  </Field>
                  <Field label="Matricule fiscal">
                    <input name="taxId" defaultValue={settings.taxId || ""} className={fieldClass} />
                  </Field>
                  <Field label="Registre de commerce">
                    <input name="rcNumber" defaultValue={settings.rcNumber || ""} className={fieldClass} />
                  </Field>
                  <Field label="Capital (TND)">
                    <input name="capitalTnd" defaultValue={settings.capitalTnd || ""} className={fieldClass} />
                  </Field>
                  <Field label="Téléphone">
                    <input name="phone" defaultValue={settings.phone || ""} className={fieldClass} />
                  </Field>
                  <Field label="E-mail">
                    <input name="email" defaultValue={settings.email || ""} className={fieldClass} />
                  </Field>
                  <Field label="IBAN">
                    <input name="bankIban" defaultValue={settings.bankIban || ""} className={fieldClass} />
                  </Field>
                  <Field label="Mode El Fatoora">
                    <select name="elfatooraMode" defaultValue={settings.elfatooraMode} className={fieldClass}>
                      <option value="OFF">Préparation seulement</option>
                      <option value="SANDBOX">Test (sandbox)</option>
                      <option value="LIVE">Production</option>
                    </select>
                  </Field>
                  <Field label="Timbre fiscal (millimes)">
                    <input name="timbreMillimes" defaultValue={settings.timbreMillimes} className={fieldClass} />
                  </Field>
                </FieldGrid>
              </OpsForm>
            </OpsPanel>

            <OpsPanel title="Barème de paie" icon="users" tone="sky" description="Taux en points de base : 918 = 9,18 %. À valider avec l’expert-comptable.">
              <OpsForm action={savePayrollConfigAction} submit="Enregistrer le barème" resetOnSuccess={false}>
                <FieldGrid>
                  <Field label="CNSS salarié">
                    <input name="cnssEmployeeBp" defaultValue={String(payroll.cnssEmployeeBp ?? 918)} className={fieldClass} />
                  </Field>
                  <Field label="CNSS employeur">
                    <input name="cnssEmployerBp" defaultValue={String(payroll.cnssEmployerBp ?? 1657)} className={fieldClass} />
                  </Field>
                  <Field label="TFP">
                    <input name="tfpBp" defaultValue={String(payroll.tfpBp ?? 200)} className={fieldClass} />
                  </Field>
                  <Field label="FOPROLOS">
                    <input name="foprolosBp" defaultValue={String(payroll.foprolosBp ?? 100)} className={fieldClass} />
                  </Field>
                </FieldGrid>
              </OpsForm>
            </OpsPanel>
          </div>
        ) : null}
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
