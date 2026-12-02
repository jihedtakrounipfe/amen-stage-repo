import { canOpenPage } from "@/lib/ops/pages"
import { guardPage } from "@/lib/ops/guard"
import { SearchSelect } from "@/app/ops/_components/search-select"
import { ACTIVITIES, isActivity } from "@/lib/ops/activities"
import { headers } from "next/headers"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing, loadCatalog, loadPurchases } from "@/lib/ops/queries"
import { freeGoodsBalances } from "@/lib/ops/free-goods"
import { formatTnd } from "@/lib/ops/money"
import { purchaseDocKind } from "@/lib/ops/labels"
import { purchaseDebt, purchaseOpen } from "@/lib/ops/ras"
import { tnMonthKey, tnMonthRange } from "@/lib/ops/live"
import { isPeriodKey, periodRange, periodTabs, type PeriodKey } from "@/lib/ops/periods"
import { OpsMissing } from "../_components/shell"
import { Field, FieldGrid, OpsForm, fieldClass } from "../_components/form"
import { OpsDrawer } from "../_components/drawer"
import { OpsDataTable } from "../_components/data-table"
import { PurchaseEntry } from "../_components/purchase-entry"
import { PurchaseSchedule } from "../_components/purchase-schedule"
import { prisma } from "@/lib/prisma"
import { dueStates } from "@/lib/ops/purchase-dues"
import { paymentMethod } from "@/lib/ops/labels"
import { OpsBadge, OpsPageHeader, OpsStatStrip, OpsTabs } from "../_components/ui"
import { OpsRowActions } from "../_components/row-actions"
import { GpsFields } from "../_components/gps-fields"
import { PartyDocsFields, type PartyDoc } from "../_components/party-fields"
import { PartyScan } from "../_components/party-scan"
import { PackQtyInput } from "../_components/pack-qty"
import { TUNISIAN_BANKS, formatRib } from "@/lib/ops/banks"
import { PlaceFields } from "../_components/place-select"
import { loadWithholdingRules } from "@/lib/ops/withholding-store"
import { formatRateBp, type WithholdingRule } from "@/lib/ops/withholding"

function rasOption(rule: WithholdingRule) {
  return `${rule.label} — ${formatRateBp(rule.rateBp)}${rule.thresholdMillimes > 0 ? ` dès ${Math.round(rule.thresholdMillimes / 1000)} TND TTC` : ""}`
}
import {
  dealAction,
  deactivateDealAction,
  grantFreeToCustomerAction,
  purchaseAction,
  recordSupplierFreeAction,
  supplierAction,
  updateSupplierAction,
  setPurchaseDuesAction,
  invoiceReceptionsAction,
} from "@/app/actions/ops"
import { receptionVat } from "@/lib/ops/receptions"
import { ReceptionPicker } from "./reception-picker"

function dinars(millimes: number) {
  return `${Math.round(millimes / 1000).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TND`
}

type SupplierRow = {
  name: string
  taxId: string | null
  phone: string | null
  city: string | null
  paymentDays: number
  rating: number
  currency: string
  contactName: string | null
  cin: string | null
  rne: string | null
  governorate: string | null
  delegation: string | null
  lat: number | null
  lng: number | null
  address: string | null
  profileStatus: string
  withholdingCode?: string | null
  taxRegime?: string
  bankName?: string | null
  bankBranch?: string | null
  rib?: string | null
  iban?: string | null
  swift?: string | null
}

function SupplierFields({
  row,
  docs,
  canValidate,
  rasRules = [],
}: {
  row?: SupplierRow
  docs?: PartyDoc[]
  canValidate?: boolean
  rasRules?: WithholdingRule[]
}) {
  return (
    <>
      <PartyScan target="fournisseur" docs={docs} />
      <Field label="Nom ou raison sociale">
        <input name="name" required defaultValue={row?.name} className={fieldClass} />
      </Field>
      <FieldGrid>
        <Field label="Contact (nom et prénom)">
          <input name="contactName" defaultValue={row?.contactName || ""} className={fieldClass} />
        </Field>
        <Field label="CIN du contact">
          <input name="cin" inputMode="numeric" maxLength={8} defaultValue={row?.cin || ""} className={fieldClass} />
        </Field>
        <Field label="N° RNE">
          <input name="rne" defaultValue={row?.rne || ""} className={fieldClass} />
        </Field>
        <PlaceFields governorate={row?.governorate} delegation={row?.delegation} />
        {canValidate ? (
          <Field label="Dossier">
            <select name="profileStatus" defaultValue={row?.profileStatus || "COMPLET"} className={fieldClass}>
              <option value="A_COMPLETER">À compléter</option>
              <option value="COMPLET">Complet (vérifié)</option>
            </select>
          </Field>
        ) : null}
      </FieldGrid>
      <Field label="Adresse">
        <input name="address" defaultValue={row?.address || ""} className={fieldClass} />
      </Field>
      <GpsFields lat={row?.lat} lng={row?.lng} />
      <FieldGrid>
        <Field label="Matricule fiscal">
          <input name="taxId" defaultValue={row?.taxId || ""} className={fieldClass} />
        </Field>
        <Field label="Téléphone">
          <input name="phone" inputMode="tel" defaultValue={row?.phone || ""} className={fieldClass} />
        </Field>
        <Field label="Ville">
          <input name="city" defaultValue={row?.city || ""} className={fieldClass} />
        </Field>
        <Field label="Délai de paiement (jours)">
          <input name="paymentDays" type="number" defaultValue={row?.paymentDays ?? 30} className={fieldClass} />
        </Field>
        <Field label="Note (1 à 5)">
          <input name="rating" type="number" min={1} max={5} defaultValue={row?.rating ?? 3} className={fieldClass} />
        </Field>
        <Field label="Devise">
          <input name="currency" defaultValue={row?.currency ?? "TND"} className={fieldClass} />
        </Field>
        <Field label="Régime fiscal">
          <select name="taxRegime" defaultValue={row?.taxRegime || "REEL"} className={fieldClass}>
            <option value="REEL">Réel — facture avec TVA</option>
            <option value="FORFAITAIRE">Personne physique au forfait — TTC sans TVA</option>
            <option value="EXONERE">Exonéré de TVA</option>
            <option value="ETRANGER">Étranger (import)</option>
          </select>
        </Field>
        {rasRules.length ? (
          <Field label="Retenue à la source" hint="Proposée à chaque facture de ce fournisseur">
            <select name="withholdingCode" defaultValue={row?.withholdingCode || "MARCHANDISES"} className={fieldClass}>
              {rasRules.map((rule) => (
                <option key={rule.code} value={rule.code}>
                  {rasOption(rule)}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
      </FieldGrid>
      <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Coordonnées bancaires</p>
      <FieldGrid>
        <Field label="Banque">
          <input name="bankName" list="ops-tn-banks" defaultValue={row?.bankName || ""} className={fieldClass} placeholder="BIAT, STB, Attijari…" />
          <datalist id="ops-tn-banks">
            {TUNISIAN_BANKS.map((bank) => (
              <option key={bank} value={bank} />
            ))}
          </datalist>
        </Field>
        <Field label="Agence">
          <input name="bankBranch" defaultValue={row?.bankBranch || ""} className={fieldClass} />
        </Field>
        <Field label="RIB (20 chiffres)">
          <input name="rib" inputMode="numeric" defaultValue={formatRib(row?.rib)} className={`${fieldClass} font-mono`} placeholder="08 006 0001234567890 12" />
        </Field>
        <Field label="IBAN" hint="Calculé d’après le RIB si vide">
          <input name="iban" defaultValue={row?.iban || ""} className={`${fieldClass} font-mono`} placeholder="TN59…" />
        </Field>
        <Field label="Code SWIFT / BIC" hint="Fournisseurs étrangers">
          <input name="swift" maxLength={11} defaultValue={row?.swift || ""} className={`${fieldClass} font-mono uppercase`} />
        </Field>
      </FieldGrid>
      <PartyDocsFields docs={docs} docHref={(id) => `/api/ops/party-docs/${id}`} />
    </>
  )
}

export default async function PurchasesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await guardPage("/achats")
  const ctx = await getOpsContext()
  if (!ctx.canPurchases && !ctx.canStock && !ctx.canSell) {
    return <p className="text-sm text-slate-600">Réservé aux achats, au stock et aux ventes.</p>
  }
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  const sp = await searchParams
  const tabs = ["receptions", "fournisseurs", "gratuites", "accords"] as const
  const defaultTab = ctx.canPurchases ? "receptions" : "gratuites"
  const tab = (tabs as readonly string[]).includes(sp.vue || "") ? (sp.vue as (typeof tabs)[number]) : defaultTab
  try {
    const [catalog, purchases, freeBalances, allRasRules] = await Promise.all([loadCatalog(ctx), loadPurchases(), freeGoodsBalances(), loadWithholdingRules()])
    const rasRules = allRasRules.filter((rule) => rule.scope === "ACHAT" && rule.active)
    const supplierDocs = await prisma.opsPartyDocument
      .findMany({
        where: { supplierId: { in: catalog.suppliers.map((supplier) => supplier.id) } },
        select: { id: true, supplierId: true, kind: true, contentType: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      })
      .catch(() => [] as Array<PartyDoc & { supplierId: string | null }>)
    const docsOfSupplier = (id: string) => supplierDocs.filter((doc) => doc.supplierId === id)
    const suppliersToComplete = catalog.suppliers.filter((supplier) => supplier.profileStatus === "A_COMPLETER").length
    // Échéanciers (table absente tant que le schéma n'est pas poussé → pas d'échéancier, pas d'erreur).
    const allDues = await prisma.opsPurchaseDue
      .findMany({ where: { purchaseId: { in: purchases.map((row) => row.id) } }, orderBy: { dueDate: "asc" } })
      .catch(() => [] as Array<{ id: string; purchaseId: string; dueDate: Date; amountMillimes: number; method: string; reference: string | null }>)
    const duesOf = (purchase: (typeof purchases)[number]) =>
      dueStates(
        allDues.filter((due) => due.purchaseId === purchase.id),
        purchase.paidMillimes + purchase.rasMillimes,
      )
    const depot = catalog.locations.find((location) => location.kind === "DEPOT")
    // Bons de réception pas encore facturés (tous, pas seulement les 60 derniers achats).
    const pendingBr = await prisma.opsPurchase.findMany({
      where: { docKind: "BR", invoicedById: null },
      include: { supplier: true, lines: { include: { product: { select: { name: true, unitsPerCarton: true } } } } },
      orderBy: { createdAt: "asc" },
    })
    const brGroups = [...new Map(pendingBr.map((row) => [row.supplierId, row.supplier.name])).entries()]
      .map(([supplierId, supplier]) => ({
        supplierId,
        supplier,
        receptions: pendingBr
          .filter((row) => row.supplierId === supplierId)
          .map((row) => ({
            id: row.id,
            number: row.number,
            date: row.createdAt.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" }),
            ref: row.invoiceRef,
            htMillimes: row.htMillimes,
            ttcMillimes: row.htMillimes + receptionVat(row.lines, row.fxMillimesPerUnit),
            lines: row.lines.map((line) => ({
              id: line.id,
              name: line.product.name,
              qty: line.qty,
              pack: line.product.unitsPerCarton > 1 ? (line.packSize === 1 ? "pc" : "ct") : "×",
              unitMilli: line.unitForeignMilli,
              vatBp: line.vatBp,
            })),
          })),
      }))
      .sort((a, b) => a.supplier.localeCompare(b.supplier, "fr"))
    const pendingBrHt = pendingBr.reduce((sum, row) => sum + row.htMillimes, 0)
    const invoiceNumberOf = new Map(purchases.map((row) => [row.id, row.number]))
    const month = tnMonthRange(tnMonthKey())
    // Réception déjà facturée : comptée par sa facture.
    const monthPurchases = purchases.filter((row) => row.createdAt >= month.from && row.createdAt < month.to && !(row.docKind === "BR" && row.invoicedById))
    const monthLanded = monthPurchases.reduce((sum, row) => sum + row.landedMillimes, 0)
    const openDebt = purchases.reduce((sum, row) => sum + purchaseOpen(row), 0)
    const period: PeriodKey = isPeriodKey(sp.periode) ? sp.periode : "mois"
    const range = periodRange(period)
    const purchaseActivity = isActivity(sp.activite) ? sp.activite : null
    const periodPurchases = purchases
      .filter((row) => (!range.from || row.createdAt >= range.from) && row.createdAt < range.to)
      .filter((row) => !purchaseActivity || row.activity === purchaseActivity)
    const tabHref = (value: string) => `${href("/achats")}?vue=${value}`

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="cart"
          eyebrow="Approvisionnement"
          title="Achats fournisseurs"
          description="Factures et réceptions, fournisseurs, gratuités reçues et données, accords de volume. Chaque réception met à jour le stock et le prix de revient."
          actions={
            ctx.canPurchases || ctx.canSell ? (
              <>
                <OpsDrawer
                  label="Nouveau fournisseur"
                  variant="secondary"
                  title="Nouveau fournisseur"
                  description={
                    ctx.canPurchases
                      ? "Photographiez la patente, le RNE et la CIN : le dossier peut être complété plus tard."
                      : "Saisissez ce que vous savez et photographiez les pièces : le service achats complétera le dossier."
                  }
                >
                  <OpsForm action={supplierAction} submit="Créer le fournisseur">
                    <SupplierFields canValidate={ctx.canPurchases} rasRules={rasRules} />
                  </OpsForm>
                </OpsDrawer>
                {ctx.canPurchases ? (
                  <>
                <OpsDrawer
                  full
                  label="Nouvel achat"
                  wide
                  title="Facture d’achat"
                  description="TVA par article, timbre fiscal, retenue à la source : le net à payer se calcule en direct. Pour un import, choisissez la devise."
                >
                  <OpsForm action={purchaseAction} submit="Enregistrer l’achat">
                    <input type="hidden" name="locationId" value={depot?.id || ""} />
                    <PurchaseEntry
                      suppliers={catalog.suppliers.map((supplier) => ({
                        id: supplier.id,
                        name: supplier.name,
                        taxRegime: supplier.taxRegime,
                        withholdingCode: supplier.withholdingCode,
                      }))}
                      products={catalog.products.map((product) => ({ id: product.id, name: product.name, costMillimes: product.costMillimes, vatBp: product.vatBp, unitsPerCarton: product.unitsPerCarton }))}
                      rules={rasRules.map((rule) => ({ code: rule.code, label: rule.label, rateBp: rule.rateBp, thresholdMillimes: rule.thresholdMillimes, base: rule.base }))}
                    />
                    <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Échéancier de paiement</p>
                    <PurchaseSchedule />
                  </OpsForm>
                </OpsDrawer>
                <OpsDrawer
                  full
                  wide
                  label="Bon de réception"
                  variant="secondary"
                  title="Bon de réception (sans facture)"
                  description="Marchandise livrée avec un BL, facture à venir : le stock et le prix de revient sont mis à jour, rien n’est dû tant qu’elle n’est pas facturée. Plusieurs réceptions pourront être reprises dans une seule facture."
                >
                  <OpsForm action={purchaseAction} submit="Enregistrer la réception">
                    <input type="hidden" name="locationId" value={depot?.id || ""} />
                    <PurchaseEntry
                      reception
                      suppliers={catalog.suppliers.map((supplier) => ({
                        id: supplier.id,
                        name: supplier.name,
                        taxRegime: supplier.taxRegime,
                        withholdingCode: supplier.withholdingCode,
                      }))}
                      products={catalog.products.map((product) => ({ id: product.id, name: product.name, costMillimes: product.costMillimes, vatBp: product.vatBp, unitsPerCarton: product.unitsPerCarton }))}
                      rules={rasRules.map((rule) => ({ code: rule.code, label: rule.label, rateBp: rule.rateBp, thresholdMillimes: rule.thresholdMillimes, base: rule.base }))}
                    />
                  </OpsForm>
                </OpsDrawer>
                {brGroups.length ? (
                  <OpsDrawer
                    label={`Facturer des réceptions (${pendingBr.length})`}
                    title="Facture fournisseur sur réceptions"
                    description="Cochez les bons de réception que reprend la facture du fournisseur. Pas de nouvelle entrée en stock : la facture porte la dette, la TVA, le timbre, la retenue et l’échéance."
                  >
                    <OpsForm action={invoiceReceptionsAction} submit="Créer la facture" pendingLabel="Facturation…">
                      <ReceptionPicker groups={brGroups} />
                      <FieldGrid>
                        <Field label="N° facture fournisseur">
                          <input name="invoiceRef" className={fieldClass} placeholder="FAC-…" />
                        </Field>
                        <Field label="Échéance" hint="Vide : selon le délai du fournisseur">
                          <input name="dueDate" type="date" className={fieldClass} />
                        </Field>
                        <Field label="Retenue à la source" hint="Selon la nature de l’achat ; appliquée dès le seuil du barème">
                          <select name="rasCode" defaultValue="" className={fieldClass}>
                            <option value="">Selon le fournisseur</option>
                            {rasRules.map((rule) => (
                              <option key={rule.code} value={rule.code}>
                                {rasOption(rule)}
                              </option>
                            ))}
                          </select>
                        </Field>
                        <Field label="Timbre fiscal">
                          <select name="timbre" defaultValue="1" className={fieldClass}>
                            <option value="1">Oui (+1 TND)</option>
                            <option value="0">Non</option>
                          </select>
                        </Field>
                      </FieldGrid>
                    </OpsForm>
                  </OpsDrawer>
                ) : null}
                  </>
                ) : null}
              </>
            ) : null
          }
        />

        <OpsStatStrip
          items={[
            { label: "Achats du mois", value: dinars(monthLanded), hint: `${monthPurchases.length} réception(s)`, icon: "cart", tone: "violet" },
            { label: "Dû aux fournisseurs", value: dinars(openDebt), hint: pendingBr.length ? `Factures non soldées · + ${dinars(pendingBrHt)} HT reçus à facturer (${pendingBr.length} BR)` : "Factures non soldées", icon: "bank", tone: openDebt > 0 ? "amber" : "slate", href: canOpenPage(ctx, "/echeances") ? `${href("/echeances")}?tab=fournisseurs` : undefined },
            { label: "Fournisseurs", value: String(catalog.suppliers.length), hint: `${catalog.deals.filter((deal) => deal.active).length} accord(s) actif(s)`, icon: "users", tone: "sky" },
            { label: "Gratuités reçues", value: String(freeBalances.reduce((sum, row) => sum + row.received, 0)), hint: `${freeBalances.reduce((sum, row) => sum + row.given, 0)} donnée(s) · le reste se vend à coût zéro`, icon: "sparkles", tone: "emerald" },
          ]}
        />

        <OpsTabs
          tabs={[
            ...(ctx.canPurchases ? [{ href: tabHref("receptions"), label: "Réceptions", active: tab === "receptions", count: purchases.length }] : []),
            ...(ctx.canPurchases
              ? [
                  {
                    href: tabHref("fournisseurs"),
                    label: suppliersToComplete ? `Fournisseurs · ${suppliersToComplete} à compléter` : "Fournisseurs",
                    active: tab === "fournisseurs",
                    count: catalog.suppliers.length,
                  },
                ]
              : []),
            { href: tabHref("gratuites"), label: "Gratuités", active: tab === "gratuites", count: freeBalances.length },
            ...(ctx.canPurchases ? [{ href: tabHref("accords"), label: "Accords de volume", active: tab === "accords", count: catalog.deals.length }] : []),
          ]}
        />

        {tab === "receptions" && ctx.canPurchases ? <OpsTabs tabs={periodTabs(href("/achats"), period, { vue: "receptions", activite: purchaseActivity ?? undefined })} /> : null}
        {tab === "receptions" && ctx.canPurchases ? (
          <OpsTabs
            tabs={[
              { href: `${href("/achats")}?${new URLSearchParams({ vue: "receptions", periode: period })}`, label: "Toutes activités", active: !purchaseActivity },
              ...ACTIVITIES.map((item) => ({
                href: `${href("/achats")}?${new URLSearchParams({ vue: "receptions", periode: period, activite: item.value })}`,
                label: item.short,
                active: purchaseActivity === item.value,
              })),
            ]}
          />
        ) : null}

        {tab === "receptions" && ctx.canPurchases ? (
          <OpsDataTable
            title="Réceptions et factures d’achat"
            description={`${range.label} · ${periodPurchases.length} pièce(s) · ${dinars(periodPurchases.reduce((sum, row) => sum + row.landedMillimes, 0))}`}
            empty="Aucun achat sur cette période."
            rows={periodPurchases}
            search={(row) => `${row.number} ${row.supplier.name} ${row.invoiceRef || ""} ${row.lines.map((line) => line.product.name).join(" ")}`}
            columns={[
              {
                key: "number",
                header: "Pièce",
                cell: (row) => (
                  <div>
                    <p className="font-semibold text-slate-900">{row.number}</p>
                    <p className="text-xs text-slate-500">
                      {row.createdAt.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" })}
                      {row.invoiceRef ? ` · ${row.invoiceRef}` : ""}
                      {row.attachmentUrl ? (
                        <>
                          {" · "}
                          <a href={`/api/ops/purchase-file/${row.id}`} target="_blank" rel="noreferrer" className="font-semibold text-violet-700 hover:underline">
                            facture jointe
                          </a>
                        </>
                      ) : null}
                    </p>
                  </div>
                ),
              },
              { key: "supplier", header: "Fournisseur", cell: (row) => row.supplier.name },
              {
                key: "lines",
                header: "Articles",
                hideOnMobile: true,
                cell: (row) => (
                  <ul className="space-y-0.5 text-xs text-slate-600">
                    {row.lines.slice(0, 3).map((line) => (
                      <li key={line.id}>
                        {line.qty} {line.product.unitsPerCarton > 1 ? (line.packSize === 1 ? "pc" : "ct") : "×"} {line.product.name}
                        {line.freeQty ? <span className="text-emerald-600"> +{line.freeQty} gratuit</span> : null}
                      </li>
                    ))}
                    {row.lines.length > 3 ? <li className="text-slate-400">+{row.lines.length - 3} autre(s)</li> : null}
                  </ul>
                ),
              },
              { key: "kind", header: "Type", cell: (row) => <OpsBadge>{purchaseDocKind(row.docKind)}</OpsBadge> },
              {
                key: "status",
                header: "Paiement",
                cell: (row) => {
                  if (row.docKind === "BR")
                    return row.invoicedById ? (
                      <OpsBadge tone="good">Facturée{invoiceNumberOf.get(row.invoicedById) ? ` · ${invoiceNumberOf.get(row.invoicedById)}` : ""}</OpsBadge>
                    ) : (
                      <OpsBadge tone="warn">À facturer</OpsBadge>
                    )
                  if (purchaseOpen(row) <= 0) return <OpsBadge tone="good">Payée</OpsBadge>
                  const dues = duesOf(row)
                  const nextDue = dues.find((due) => due.state !== "soldee")
                  const late = nextDue ? nextDue.dueDate.getTime() < Date.now() - 43_200_000 : row.dueDate ? row.dueDate.getTime() < Date.now() : false
                  return (
                    <div>
                      <OpsBadge tone={late ? "danger" : "warn"}>Reste {formatTnd(purchaseOpen(row))}</OpsBadge>
                      <p className="mt-1 text-xs text-slate-500">
                        {nextDue
                          ? `Prochaine : ${nextDue.dueDate.toLocaleDateString("fr-FR")} · ${formatTnd(nextDue.remaining)}${dues.length > 1 ? ` (${dues.filter((due) => due.state === "soldee").length}/${dues.length})` : ""}`
                          : row.dueDate
                            ? `Échéance : ${row.dueDate.toLocaleDateString("fr-FR")}`
                            : "Sans échéance"}
                      </p>
                    </div>
                  )
                },
              },
              {
                key: "schedule",
                header: "",
                className: "text-right",
                cell: (row) =>
                  purchaseOpen(row) > 0 ? (
                    <div className="flex justify-end">
                      <OpsDrawer
                        label="Échéancier"
                        size="sm"
                        variant="secondary"
                        icon="none"
                        title={`Échéancier · ${row.supplier.name}`}
                        description={`Facture ${row.number} · total ${formatTnd(purchaseDebt(row))} · reste ${formatTnd(purchaseOpen(row))}. Les règlements déjà faits soldent les premières échéances.`}
                      >
                        {duesOf(row).length ? (
                          <ul className="mb-5 space-y-1.5">
                            {duesOf(row).map((due) => (
                              <li key={due.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                                <span>
                                  {due.dueDate.toLocaleDateString("fr-FR")} · {paymentMethod(due.method)}
                                  {due.reference ? ` · ${due.reference}` : ""}
                                </span>
                                <OpsBadge tone={due.state === "soldee" ? "good" : due.state === "partielle" ? "warn" : "neutral"}>
                                  {due.state === "soldee" ? "Soldée" : formatTnd(due.remaining)}
                                </OpsBadge>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        <OpsForm action={setPurchaseDuesAction} submit="Enregistrer l’échéancier">
                          <input type="hidden" name="purchaseId" value={row.id} />
                          <PurchaseSchedule
                            allowEmpty={false}
                            initial={(() => {
                              const total = purchaseDebt(row)
                              return duesOf(row).map((due) => ({
                                date: due.dueDate.toISOString().slice(0, 10),
                                pct: total > 0 ? Math.round((due.amountMillimes * 10_000) / total) / 100 : 0,
                                method: due.method,
                                reference: due.reference,
                              }))
                            })()}
                          />
                        </OpsForm>
                      </OpsDrawer>
                    </div>
                  ) : null,
              },
              { key: "landed", header: "Coût total", className: "text-right", cell: (row) => <span className="font-semibold tabular-nums">{formatTnd(row.docKind === "CHARGE" ? row.htMillimes : row.landedMillimes)}</span> },
            ]}
          />
        ) : null}

        {tab === "fournisseurs" && ctx.canPurchases ? (
          <OpsDataTable
            title="Fournisseurs"
            empty="Aucun fournisseur. Utilisez « Nouveau fournisseur »."
            rows={catalog.suppliers}
            search={(row) => [row.name, row.contactName, row.city, row.delegation, row.governorate, row.phone, row.taxId, row.cin, row.rne].filter(Boolean).join(" ")}
            columns={[
              {
                key: "name",
                header: "Fournisseur",
                cell: (row) => (
                  <div>
                    <p className="font-semibold text-slate-900">{row.name}</p>
                    <p className="text-xs text-slate-500">{[row.contactName, row.delegation || row.city, row.phone].filter(Boolean).join(" · ") || "—"}</p>
                    {row.profileStatus === "A_COMPLETER" ? (
                      <div className="mt-1">
                        <OpsBadge tone="warn">Dossier à compléter{docsOfSupplier(row.id).length ? ` · ${docsOfSupplier(row.id).length} pièce(s)` : ""}</OpsBadge>
                      </div>
                    ) : null}
                  </div>
                ),
              },
              { key: "terms", header: "Délai", cell: (row) => `${row.paymentDays} j` },
              { key: "currency", header: "Devise", cell: (row) => row.currency },
              { key: "rating", header: "Note", cell: (row) => <span className="text-amber-500">{"★".repeat(row.rating)}<span className="text-slate-200">{"★".repeat(5 - row.rating)}</span></span> },
              {
                key: "actions",
                header: "",
                className: "text-right",
                cell: (row) => (
                  <div className="flex justify-end">
                    <OpsRowActions
                      editTitle={`Modifier ${row.name}`}
                      editContent={
                        <OpsForm action={updateSupplierAction} submit="Enregistrer">
                          <input type="hidden" name="id" value={row.id} />
                          <SupplierFields row={row} docs={docsOfSupplier(row.id)} canValidate rasRules={rasRules} />
                        </OpsForm>
                      }
                    />
                  </div>
                ),
              },
            ]}
          />
        ) : null}

        {tab === "gratuites" ? (
          <OpsDataTable
            title="Solde des gratuités"
            description="Les gratuités reçues entrent au stock à coût zéro : elles se vendent normalement (cas le plus courant) et font baisser le prix de revient moyen, donc monter la marge. Seules celles données à un client sortent sans vente."
            empty="Aucune gratuité enregistrée."
            rows={freeBalances.map((row) => ({ ...row, id: row.productId }))}
            actions={
              ctx.canSell || ctx.canStock ? (
                <>
                  {ctx.canPurchases || ctx.canStock ? (
                    <OpsDrawer label="Gratuité reçue" variant="secondary" size="sm" title="Gratuité reçue d’un fournisseur" description="Hors facture d’achat. Choisissez l’emplacement : elle entre au stock à coût zéro et se vend comme le reste.">
                      <OpsForm action={recordSupplierFreeAction} submit="Enregistrer">
                        <Field label="Article">
                          <SearchSelect name="productId" options={catalog.products.map((product) => ({ value: product.id, label: `${product.name}` }))} required quickCreate="product" />
                        </Field>
                        <FieldGrid>
                          <Field label="Fournisseur">
                            <SearchSelect name="supplierId" options={catalog.suppliers.map((supplier) => ({ value: supplier.id, label: `${supplier.name}` }))} emptyLabel="—" quickCreate="supplier" />
                          </Field>
                          <Field label="Entrée en stock">
                            <select name="locationId" className={fieldClass}>
                              <option value="">Solde seulement</option>
                              {catalog.locations.map((location) => (
                                <option key={location.id} value={location.id}>
                                  {location.name}
                                </option>
                              ))}
                            </select>
                          </Field>
                          <Field label="Quantité">
                            <PackQtyInput packs={Object.fromEntries(catalog.products.map((product) => [product.id, product.unitsPerCarton]))} />
                          </Field>
                          <Field label="Note">
                            <input name="note" className={fieldClass} />
                          </Field>
                        </FieldGrid>
                      </OpsForm>
                    </OpsDrawer>
                  ) : null}
                  <OpsDrawer label="Donner une gratuité" size="sm" title="Donner une gratuité à un client" description="Sort du stock et du solde des gratuités, sans chiffre d’affaires.">
                    <OpsForm action={grantFreeToCustomerAction} submit="Enregistrer le don">
                      <Field label="Client">
                        <SearchSelect name="customerId" options={catalog.customers.map((customer) => ({ value: customer.id, label: `${customer.name}` }))} required />
                      </Field>
                      <FieldGrid>
                        <Field label="Article">
                          <SearchSelect name="productId" options={catalog.products.map((product) => ({ value: product.id, label: `${product.name}` }))} required quickCreate="product" />
                        </Field>
                        <Field label="Depuis">
                          <select name="locationId" className={fieldClass}>
                            {catalog.locations.map((location) => (
                              <option key={location.id} value={location.id}>
                                {location.name}
                              </option>
                            ))}
                          </select>
                        </Field>
                        <Field label="Quantité">
                          <PackQtyInput packs={Object.fromEntries(catalog.products.map((product) => [product.id, product.unitsPerCarton]))} />
                        </Field>
                        <Field label="Motif">
                          <input name="note" placeholder="Promo, lancement…" className={fieldClass} />
                        </Field>
                      </FieldGrid>
                    </OpsForm>
                  </OpsDrawer>
                </>
              ) : null
            }
            columns={[
              {
                key: "p",
                header: "Article",
                cell: (row) => (
                  <div>
                    <p className="font-semibold text-slate-900">{row.name}</p>
                    <p className="text-xs text-slate-400">{row.sku}</p>
                  </div>
                ),
              },
              { key: "in", header: "Reçues", className: "text-right tabular-nums", cell: (row) => row.received },
              { key: "out", header: "Données", className: "text-right tabular-nums", cell: (row) => row.given },
              {
                key: "av",
                header: "Vendues ou en stock",
                className: "text-right",
                cell: (row) => <span className="tabular-nums text-slate-600">{Math.max(0, row.available)}</span>,
              },
            ]}
          />
        ) : null}

        {tab === "accords" && ctx.canPurchases ? (
          <OpsDataTable
            title="Accords de volume"
            description="Gratuités ou ristournes accordées par le fournisseur à partir d’une quantité."
            empty="Aucun accord."
            rows={catalog.deals}
            actions={
              <OpsDrawer label="Nouvel accord" size="sm" title="Accord de volume">
                <OpsForm action={dealAction} submit="Enregistrer l’accord">
                  <FieldGrid>
                    <Field label="Fournisseur">
                      <SearchSelect name="supplierId" options={catalog.suppliers.map((supplier) => ({ value: supplier.id, label: `${supplier.name}` }))} required quickCreate="supplier" />
                    </Field>
                    <Field label="Article">
                      <SearchSelect name="productId" options={catalog.products.map((product) => ({ value: product.id, label: `${product.name}` }))} emptyLabel="Tous les articles" quickCreate="product" />
                    </Field>
                  </FieldGrid>
                  <Field label="Libellé">
                    <input name="label" placeholder="Ex. 10 cartons + 1 gratuit" className={fieldClass} />
                  </Field>
                  <FieldGrid cols={3}>
                    <Field label="À partir de (unités)">
                      <input name="minQty" type="number" required className={fieldClass} />
                    </Field>
                    <Field label="Gratuités">
                      <input name="freeQty" type="number" className={fieldClass} />
                    </Field>
                    <Field label="Ristourne %">
                      <input name="rebate" inputMode="decimal" className={fieldClass} />
                    </Field>
                  </FieldGrid>
                </OpsForm>
              </OpsDrawer>
            }
            columns={[
              { key: "supplier", header: "Fournisseur", cell: (row) => <span className="font-semibold text-slate-900">{row.supplier.name}</span> },
              { key: "label", header: "Accord", cell: (row) => row.label },
              { key: "status", header: "Statut", cell: (row) => <OpsBadge tone={row.active ? "good" : "neutral"}>{row.active ? "Actif" : "Inactif"}</OpsBadge> },
              {
                key: "actions",
                header: "",
                className: "text-right",
                cell: (row) =>
                  row.active ? (
                    <div className="flex justify-end">
                      <OpsDrawer label="Désactiver" variant="danger" size="sm" icon="none" title={`Désactiver « ${row.label} » ?`}>
                        <OpsForm action={deactivateDealAction} submit="Confirmer la désactivation" tone="danger">
                          <input type="hidden" name="id" value={row.id} />
                        </OpsForm>
                      </OpsDrawer>
                    </div>
                  ) : null,
              },
            ]}
          />
        ) : null}
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
