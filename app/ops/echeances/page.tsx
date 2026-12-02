import { guardPage } from "@/lib/ops/guard"
import { headers } from "next/headers"
import { Phone } from "lucide-react"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing } from "@/lib/ops/queries"
import { formatTnd } from "@/lib/ops/money"
import { paymentMethod } from "@/lib/ops/labels"
import { agingBucket } from "@/lib/ops/coverage-products"
import { purchaseDebt, purchaseOpen, settleSlice } from "@/lib/ops/ras"
import { DUE_BUCKET_LABEL, dueBucket, dueStates, type DueBucket } from "@/lib/ops/purchase-dues"
import { prisma } from "@/lib/prisma"
import { invoicedDeliveryRows } from "@/lib/ops/invoiced"
import { OpsMissing } from "../_components/shell"
import { Field, FieldGrid, OpsForm, fieldClass } from "../_components/form"
import { OpsDrawer } from "../_components/drawer"
import { OpsDataTable } from "../_components/data-table"
import { OpsBadge, OpsCard, OpsPageHeader, OpsStatStrip, OpsTabs } from "../_components/ui"
import { paySupplierAction } from "@/app/actions/ops-field"
import { paymentAction } from "@/app/actions/ops"

const AGING = [
  { key: "a_echoir", label: "À échoir", color: "bg-emerald-500" },
  { key: "j30", label: "1–30 j", color: "bg-amber-400" },
  { key: "j60", label: "31–60 j", color: "bg-orange-500" },
  { key: "j90", label: "61–90 j", color: "bg-rose-500" },
  { key: "j90plus", label: "+ 90 j", color: "bg-rose-700" },
  { key: "sans", label: "Sans date", color: "bg-slate-300" },
] as const

function dinars(millimes: number) {
  return `${Math.round(millimes / 1000).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TND`
}

function shortDate(value: Date | null) {
  if (!value) return "Sans date"
  return value.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" })
}

function dueBadge(dueDate: Date | null, now: Date) {
  if (!dueDate) return <OpsBadge>Sans date</OpsBadge>
  const days = Math.floor((now.getTime() - dueDate.getTime()) / 86_400_000)
  if (days > 0) return <OpsBadge tone="danger">Retard {days} j</OpsBadge>
  if (days > -3) return <OpsBadge tone="warn">Échéance proche</OpsBadge>
  return <OpsBadge tone="good">Dans {-days} j</OpsBadge>
}

export default async function DuesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await guardPage("/echeances")
  const ctx = await getOpsContext()
  if (!ctx.canSell && !ctx.canFinance && !ctx.canPurchases) return <p className="text-sm text-slate-600">Réservé au commerce et à la caisse.</p>
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  const sp = await searchParams
  const canSuppliers = ctx.canPurchases || ctx.canFinance
  const tab = sp.tab === "fournisseurs" && canSuppliers ? "fournisseurs" : sp.tab === "effets" ? "effets" : "clients"
  try {
    const now = new Date()
    const [docs, invoicedBl, purchases, effects] = await Promise.all([
      prisma.opsDocument.findMany({
        where: {
          status: { in: ["CONFIRMED", "PARTIAL"] },
          kind: { not: "AVOIR" },
          ...(ctx.seeAllClients || ctx.canFinance ? {} : { sellerUserId: ctx.userId }),
        },
        include: { customer: true },
        orderBy: { dueDate: "asc" },
        take: 300,
      }),
      invoicedDeliveryRows(),
      canSuppliers
        ? prisma.opsPurchase.findMany({ where: { status: { not: "PAID" }, docKind: { not: "BR" } }, include: { supplier: true }, orderBy: { dueDate: "asc" }, take: 100 })
        : Promise.resolve([]),
      prisma.opsPayment.findMany({
        where: {
          method: { in: ["CHECK", "TRAITE"] },
          ...(ctx.seeAllClients || ctx.canFinance ? {} : { document: { sellerUserId: ctx.userId } }),
        },
        include: { document: { include: { customer: true } } },
        orderBy: { dueDate: "asc" },
        take: 100,
      }),
    ])

    const invoiced = new Set(invoicedBl.map((row) => row.sourceDocumentId))
    const openDocs = docs
      .filter((doc) => !(doc.kind === "DELIVERY" && invoiced.has(doc.id)))
      .map((doc) => ({ ...doc, due: Math.max(0, doc.totalMillimes - doc.paidMillimes) }))
      .filter((doc) => doc.due > 0)
    const clientDue = openDocs.reduce((sum, doc) => sum + doc.due, 0)
    const lateDue = openDocs.filter((doc) => doc.dueDate && doc.dueDate < now).reduce((sum, doc) => sum + doc.due, 0)
    const openPurchases = purchases.filter((row) => purchaseOpen(row) > 0)
    // Échéances fournisseurs : l'échéancier s'il existe, sinon une seule échéance à la date de la facture.
    const dueRows = canSuppliers
      ? await prisma.opsPurchaseDue
          .findMany({ where: { purchaseId: { in: openPurchases.map((row) => row.id) } } })
          .catch(() => [] as Array<{ id: string; purchaseId: string; dueDate: Date; amountMillimes: number; method: string; reference: string | null }>)
      : []
    const supplierDues = openPurchases.flatMap((purchase) => {
      const planned = dueRows.filter((due) => due.purchaseId === purchase.id)
      const base = planned.length
        ? planned
        : [{ id: purchase.id, purchaseId: purchase.id, dueDate: purchase.dueDate ?? purchase.createdAt, amountMillimes: purchaseDebt(purchase), method: "TRANSFER", reference: null }]
      return dueStates(base, purchase.paidMillimes + purchase.rasMillimes)
        .filter((due) => due.remaining > 0)
        .map((due, index, list) => ({ ...due, id: `${purchase.id}-${due.id}`, purchase, rank: index + 1, of: list.length, bucket: dueBucket(due.dueDate, now) }))
    }).sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
    const bucketTotals = (["retard", "semaine", "mois", "plus_tard"] as DueBucket[]).map((bucket) => ({
      bucket,
      total: supplierDues.filter((due) => due.bucket === bucket).reduce((sum, due) => sum + due.remaining, 0),
      count: supplierDues.filter((due) => due.bucket === bucket).length,
    }))
    const supplierDue = openPurchases.reduce((sum, row) => sum + purchaseOpen(row), 0)
    const upcomingEffects = effects.filter((payment) => !payment.dueDate || payment.dueDate >= new Date(now.getTime() - 86_400_000))
    const effectsTotal = upcomingEffects.reduce((sum, payment) => sum + payment.amountMillimes, 0)

    const buckets = Object.fromEntries(AGING.map((item) => [item.key, 0])) as Record<string, number>
    for (const doc of openDocs) buckets[agingBucket(doc.dueDate, now)] += doc.due

    const tabHref = (value: string) => `${href("/echeances")}${value === "clients" ? "" : `?tab=${value}`}`

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="wallet"
          eyebrow="Crédit"
          title="Crédits & échéances"
          description="Ce que les clients doivent, ce que la société doit à ses fournisseurs, et les chèques et traites à encaisser."
        />

        <OpsStatStrip
          items={[
            { label: "Clients doivent", value: dinars(clientDue), hint: `${openDocs.length} pièce(s) ouvertes`, icon: "wallet", tone: "violet" },
            { label: "Dont en retard", value: dinars(lateDue), hint: clientDue ? `${Math.round((lateDue * 100) / clientDue)} % de l’encours` : "—", icon: "alert", tone: lateDue > 0 ? "rose" : "emerald" },
            { label: "Chèques & traites", value: dinars(effectsTotal), hint: `${upcomingEffects.length} effet(s) à encaisser`, icon: "card", tone: "sky" },
            ...(canSuppliers
              ? [{ label: "Dû aux fournisseurs", value: dinars(supplierDue), hint: `${openPurchases.length} facture(s)`, icon: "bank" as const, tone: "amber" as const }]
              : []),
          ]}
        />

        {/* Ancienneté des créances */}
        <OpsCard className="p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-slate-900">Ancienneté des créances clients</h2>
            <p className="text-sm text-slate-500">{dinars(clientDue)} au total</p>
          </div>
          <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
            {AGING.map((item) =>
              buckets[item.key] > 0 ? (
                <div key={item.key} className={item.color} style={{ width: `${(buckets[item.key] * 100) / Math.max(1, clientDue)}%` }} title={item.label} />
              ) : null,
            )}
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {AGING.map((item) => (
              <li key={item.key}>
                <p className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className={`h-2 w-2 rounded-full ${item.color}`} />
                  {item.label}
                </p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900">{dinars(buckets[item.key] || 0)}</p>
              </li>
            ))}
          </ul>
        </OpsCard>

        <OpsTabs
          tabs={[
            { href: tabHref("clients"), label: "Clients à encaisser", active: tab === "clients", count: openDocs.length },
            { href: tabHref("effets"), label: "Chèques & traites", active: tab === "effets", count: upcomingEffects.length },
            ...(canSuppliers ? [{ href: tabHref("fournisseurs"), label: "Échéances fournisseurs", active: tab === "fournisseurs", count: supplierDues.length }] : []),
          ]}
        />

        {tab === "clients" ? (
          <OpsDataTable
            title="Clients à encaisser"
            empty="Aucun encours client. Bravo !"
            rows={openDocs}
            searchPlaceholder="Client, numéro de pièce…"
            search={(doc) => `${doc.customer?.name || ""} ${doc.number} ${doc.customer?.city || ""}`}
            columns={[
              {
                key: "client",
                header: "Client",
                cell: (doc) => (
                  <div>
                    <p className="font-semibold text-slate-900">{doc.customer?.name || "Passant"}</p>
                    <p className="text-xs text-slate-500">
                      {doc.number} · {doc.customer?.city || "—"}
                    </p>
                  </div>
                ),
              },
              { key: "due", header: "Échéance", cell: (doc) => <div><p>{shortDate(doc.dueDate)}</p><div className="mt-1">{dueBadge(doc.dueDate, now)}</div></div> },
              {
                key: "left",
                header: "Reste à payer",
                className: "text-right",
                cell: (doc) => (
                  <div className="text-right">
                    <p className="font-semibold tabular-nums text-slate-900">{formatTnd(doc.due)}</p>
                    <p className="text-xs text-slate-400">sur {formatTnd(doc.totalMillimes)}</p>
                  </div>
                ),
              },
              {
                key: "actions",
                header: "",
                className: "text-right",
                cell: (doc) => (
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {doc.customer?.phone ? (
                      <a
                        href={`tel:${doc.customer.phone}`}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"
                      >
                        <Phone className="h-3.5 w-3.5" /> Appeler
                      </a>
                    ) : null}
                    {ctx.canSell || ctx.canCash ? (
                      <OpsDrawer
                        label="Encaisser"
                        size="sm"
                        icon="none"
                        title={`Encaisser ${doc.customer?.name || doc.number}`}
                        description={`Pièce ${doc.number} · reste ${formatTnd(doc.due)}. Un paiement partiel est possible.`}
                      >
                        <OpsForm action={paymentAction} submit="Enregistrer le paiement">
                          <input type="hidden" name="documentId" value={doc.id} />
                          <FieldGrid>
                            <Field label="Montant reçu (TND)">
                              <input name="amount" inputMode="decimal" defaultValue={(doc.due / 1000).toFixed(3)} className={fieldClass} />
                            </Field>
                            <Field label="Mode">
                              <select name="method" className={fieldClass} defaultValue="CASH">
                                <option value="CASH">Espèces</option>
                                <option value="CHECK">Chèque</option>
                                <option value="TRAITE">Traite</option>
                                <option value="TRANSFER">Virement</option>
                              </select>
                            </Field>
                            <Field label="Échéance (chèque / traite)">
                              <input name="dueDate" type="date" className={fieldClass} />
                            </Field>
                            <Field label="Banque / numéro">
                              <input name="reference" className={fieldClass} />
                            </Field>
                          </FieldGrid>
                        </OpsForm>
                      </OpsDrawer>
                    ) : null}
                  </div>
                ),
              },
            ]}
          />
        ) : null}

        {tab === "effets" ? (
          <OpsDataTable
            title="Chèques et traites reçus"
            empty="Aucun chèque ni traite en portefeuille."
            rows={upcomingEffects}
            search={(payment) => `${payment.document.customer?.name || ""} ${payment.reference || ""} ${payment.document.number}`}
            columns={[
              {
                key: "client",
                header: "Client",
                cell: (payment) => (
                  <div>
                    <p className="font-semibold text-slate-900">{payment.document.customer?.name || payment.document.number}</p>
                    <p className="text-xs text-slate-500">
                      {paymentMethod(payment.method)} · {payment.reference || "Sans numéro"}
                    </p>
                  </div>
                ),
              },
              { key: "due", header: "À encaisser le", cell: (payment) => <div><p>{shortDate(payment.dueDate)}</p><div className="mt-1">{dueBadge(payment.dueDate, now)}</div></div> },
              { key: "amount", header: "Montant", className: "text-right", cell: (payment) => <span className="font-semibold tabular-nums">{formatTnd(payment.amountMillimes)}</span> },
            ]}
          />
        ) : null}

        {tab === "fournisseurs" ? (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {bucketTotals.map((item) => (
                <OpsCard key={item.bucket} className={`p-4 ${item.bucket === "retard" && item.total > 0 ? "ring-rose-200" : ""}`}>
                  <p className={`text-xs font-semibold ${item.bucket === "retard" && item.total > 0 ? "text-rose-600" : item.bucket === "semaine" ? "text-amber-700" : "text-slate-500"}`}>
                    {DUE_BUCKET_LABEL[item.bucket]}
                  </p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">{dinars(item.total)}</p>
                  <p className="text-xs text-slate-400">{item.count} échéance(s)</p>
                </OpsCard>
              ))}
            </div>
            <OpsDataTable
              title="Échéances fournisseurs"
              description="Chaque échéance de chaque facture, de la plus urgente à la plus lointaine. La retenue à la source (selon le barème du fournisseur) est déduite au règlement et donne un certificat."
              empty="Aucune échéance fournisseur à payer."
              rows={supplierDues}
              search={(due) => `${due.purchase.supplier.name} ${due.purchase.number} ${due.purchase.invoiceRef || ""} ${due.reference || ""}`}
              columns={[
                {
                  key: "supplier",
                  header: "Fournisseur",
                  cell: (due) => (
                    <div>
                      <p className="font-semibold text-slate-900">{due.purchase.supplier.name}</p>
                      <p className="text-xs text-slate-500">
                        {due.purchase.number}
                        {due.purchase.invoiceRef ? ` · Fact. ${due.purchase.invoiceRef}` : ""}
                        {due.of > 1 ? ` · échéance ${due.rank}/${due.of}` : ""}
                      </p>
                    </div>
                  ),
                },
                { key: "due", header: "Échéance", cell: (due) => <div><p>{shortDate(due.dueDate)}</p><div className="mt-1">{dueBadge(due.dueDate, now)}</div></div> },
                {
                  key: "method",
                  header: "Mode",
                  cell: (due) => (
                    <div className="text-sm">
                      <p>{paymentMethod(due.method)}</p>
                      {due.reference ? <p className="text-xs text-slate-400">{due.reference}</p> : null}
                    </div>
                  ),
                },
                {
                  key: "left",
                  header: "À payer",
                  className: "text-right",
                  cell: (due) => (
                    <div className="text-right">
                      <p className="font-semibold tabular-nums text-slate-900">{formatTnd(due.remaining)}</p>
                      {due.covered > 0 ? <p className="text-xs text-slate-400">déjà {formatTnd(due.covered)}</p> : null}
                    </div>
                  ),
                },
                {
                  key: "actions",
                  header: "",
                  className: "text-right",
                  cell: (due) => (
                    <div className="flex justify-end">
                      <OpsDrawer
                        label="Régler"
                        size="sm"
                        icon="none"
                        title={`Régler ${due.purchase.supplier.name}`}
                        description={(() => {
                          const slice = settleSlice(due.purchase, due.remaining, due.purchase.rasBp > 0)
                          const ras = slice.ras > 0 ? ` · retenue ${formatTnd(slice.ras)} (${(due.purchase.rasBp / 100).toLocaleString("fr-FR")} %), net à verser ${formatTnd(slice.net)}` : " · sans retenue"
                          return `Facture ${due.purchase.number} · échéance du ${shortDate(due.dueDate)} · ${formatTnd(due.remaining)}${ras} (reste total ${formatTnd(purchaseOpen(due.purchase))})`
                        })()}
                      >
                        <OpsForm action={paySupplierAction} submit="Enregistrer le règlement">
                          <input type="hidden" name="purchaseId" value={due.purchase.id} />
                          <input type="hidden" name="ras" value={due.purchase.rasBp > 0 ? "1" : "0"} />
                          <FieldGrid>
                            <Field label="Montant (TND)">
                              <input name="amount" inputMode="decimal" defaultValue={(due.remaining / 1000).toFixed(3)} className={fieldClass} />
                            </Field>
                            <Field label="Mode">
                              <select name="method" className={fieldClass} defaultValue={due.method === "TRAITE" ? "CHECK" : due.method}>
                                <option value="TRANSFER">Virement</option>
                                <option value="CHECK">Chèque / traite</option>
                                <option value="CASH">Espèces</option>
                              </select>
                            </Field>
                          </FieldGrid>
                          <Field label="Référence">
                            <input name="reference" defaultValue={due.reference || ""} className={fieldClass} />
                          </Field>
                        </OpsForm>
                      </OpsDrawer>
                    </div>
                  ),
                },
              ]}
            />
          </>
        ) : null}
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
