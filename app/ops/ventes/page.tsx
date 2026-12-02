import { canOpenPage } from "@/lib/ops/pages"
import { guardPage } from "@/lib/ops/guard"
import type { OpsActivity } from "@prisma/client"
import { ACTIVITIES, isActivity } from "@/lib/ops/activities"
import Link from "next/link"
import { cookies, headers } from "next/headers"
import { Eye, Printer, Undo2 } from "lucide-react"
import { invoicedDeliveryIds } from "@/lib/ops/invoiced"
import { BlPicker } from "./bl-picker"
import { RememberView } from "./remember-view"
import { prisma } from "@/lib/prisma"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing } from "@/lib/ops/queries"
import { formatTnd } from "@/lib/ops/money"
import { documentKind, documentStatus, paymentMethod, saleChannel } from "@/lib/ops/labels"
import { documentSign } from "@/lib/ops/live"
import { isPeriodKey, periodTabs, periodWhere, type PeriodKey } from "@/lib/ops/periods"
import { OpsMissing } from "../_components/shell"
import { Field, FieldGrid, OpsForm, fieldClass } from "../_components/form"
import { OpsDrawer } from "../_components/drawer"
import { OpsDataTable } from "../_components/data-table"
import { OpsBadge, OpsLinkButton, OpsPageHeader, OpsStatStrip, OpsTabs, buttonClass } from "../_components/ui"
import { OpsDangerSubmit } from "../_components/row-actions"
import { paymentAction, cancelSaleAction, invoiceFromDeliveryAction, invoiceDeliveriesAction } from "@/app/actions/ops"
import { loadWithholdingRules, findRule } from "@/lib/ops/withholding-store"
import { saleWithholding } from "@/lib/ops/withholding"

type Kind = "TICKET" | "DELIVERY" | "INVOICE" | "SERVICE" | "AVOIR"
const KINDS: Array<{ value: Kind; label: string }> = [
  { value: "DELIVERY", label: "BL" },
  { value: "INVOICE", label: "Factures" },
  { value: "AVOIR", label: "Avoirs" },
  { value: "TICKET", label: "Tickets" },
]
const VIEW_COOKIE = "ops-ventes-kind"

const ICON_BUTTON = "inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white text-slate-600 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-50 hover:text-violet-700"

function dinars(millimes: number) {
  const sign = millimes < 0 ? "-" : ""
  return `${sign}${Math.round(Math.abs(millimes) / 1000).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TND`
}

export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await guardPage("/ventes")
  const ctx = await getOpsContext()
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  const sp = await searchParams
  const remembered = (await cookies()).get(VIEW_COOKIE)?.value
  const asked = sp.kind ?? remembered ?? "all"
  const kind = KINDS.some((item) => item.value === asked) ? (asked as Kind) : null
  const period: PeriodKey = isPeriodKey(sp.periode) ? sp.periode : "mois"
  try {
    const scope = ctx.seeAllClients || ctx.canFinance ? {} : { sellerUserId: ctx.userId }
    const activity = isActivity(sp.activite) ? sp.activite : null
    const activityScope = activity
      ? { activity: activity as OpsActivity }
      : ctx.activities.length
        ? { activity: { in: ctx.activities as OpsActivity[] } }
        : {}
    // Filtre vendeur : pour ceux qui voient toutes les ventes (direction, comptable, superviseur).
    const seesAll = Object.keys(scope).length === 0
    const sellerFilter = seesAll && sp.vendeur ? sp.vendeur : null
    const [documents, sellerRows] = await Promise.all([
      prisma.opsDocument.findMany({
        where: {
          ...scope,
          ...activityScope,
          createdAt: periodWhere(period),
          ...(kind ? { kind } : {}),
          ...(sp.channel ? { channel: sp.channel } : {}),
          ...(sp.status ? { status: sp.status as "DRAFT" | "CONFIRMED" | "PARTIAL" | "PAID" | "CANCELLED" } : {}),
          ...(sellerFilter ? { sellerUserId: sellerFilter } : {}),
          ...(sp.tournee ? { tourId: sp.tournee } : {}),
        },
        include: { customer: true, lines: true, payments: true, tour: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 300,
      }),
      seesAll
        ? prisma.opsDocument.groupBy({ by: ["sellerUserId"], where: { ...activityScope, createdAt: periodWhere(period), ...(kind ? { kind } : {}) }, _count: true })
        : Promise.resolve([] as Array<{ sellerUserId: string; _count: number }>),
    ])
    const sellerUsers = await prisma.user.findMany({
      where: { id: { in: [...new Set([...documents.map((doc) => doc.sellerUserId), ...sellerRows.map((row) => row.sellerUserId)])] } },
      select: { id: true, name: true, email: true },
    })
    const sellerName = (id: string) => {
      const user = sellerUsers.find((row) => row.id === id)
      return user?.name || user?.email || "—"
    }

    const saleRule = findRule(await loadWithholdingRules(), "VENTE", "VENTE")
    const alreadyWithheld = (doc: (typeof documents)[number]) => doc.payments.filter((payment) => payment.method === "WITHHOLDING").reduce((sum, payment) => sum + payment.amountMillimes, 0)
    const expectedWithholding = (doc: (typeof documents)[number]) =>
      doc.kind !== "INVOICE" ? 0 : Math.max(0, saleWithholding(saleRule, doc) - alreadyWithheld(doc))
    const counted = documents.filter((doc) => doc.status !== "CANCELLED" && !(doc.kind === "INVOICE" && doc.sourceDocumentId))
    const ht = counted.reduce((sum, doc) => sum + documentSign(doc.kind) * doc.htMillimes, 0)
    const margin = counted.reduce(
      (sum, doc) => sum + documentSign(doc.kind) * doc.lines.reduce((acc, line) => acc + line.qty * (line.unitHtMillimes - line.costMillimes), 0),
      0,
    )
    const sales = counted.filter((doc) => doc.kind !== "AVOIR")
    const left = sales.reduce((sum, doc) => sum + Math.max(0, doc.totalMillimes - doc.paidMillimes), 0)
    const invoicedBl = await invoicedDeliveryIds()
    const blOpen = documents.filter((doc) => doc.kind === "DELIVERY" && doc.status !== "CANCELLED" && !invoicedBl.has(doc.id))
    const blToInvoice = blOpen.length
    const canInvoiceBl = ctx.canSell && (ctx.canInvoice || ctx.role === "ADMIN")
    const blGroups = [...new Map(blOpen.filter((doc) => doc.customerId).map((doc) => [doc.customerId as string, doc.customer?.name || "Client"])).entries()]
      .map(([customerId, customer]) => ({
        customerId,
        customer,
        bls: blOpen
          .filter((doc) => doc.customerId === customerId)
          .map((doc) => ({ id: doc.id, number: doc.number, date: doc.createdAt.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" }), total: formatTnd(doc.totalMillimes) })),
      }))
      .sort((a, b) => a.customer.localeCompare(b.customer, "fr"))

    const query = (patch: Record<string, string | null>) => {
      const params = new URLSearchParams()
      const next = { kind: kind ?? "all", periode: period, channel: sp.channel ?? "", status: sp.status ?? "", vendeur: sellerFilter ?? "", tournee: sp.tournee ?? "", activite: activity ?? "", ...patch }
      for (const [key, value] of Object.entries(next)) if (value && !(key === "periode" && value === "mois")) params.set(key, value)
      const qs = params.toString()
      return `${href("/ventes")}${qs ? `?${qs}` : ""}`
    }

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="receipt"
          eyebrow="Commercial"
          title="Ventes & factures"
          description="Tickets, bons de livraison, factures et avoirs. Encaissez, facturez un BL ou imprimez en un clic."
          actions={
            ctx.canSell ? (
              <>
                {canOpenPage(ctx, "/ventes/avoir") ? (
                  <OpsLinkButton href={href("/ventes/avoir")} variant="secondary">
                    Retour / avoir
                  </OpsLinkButton>
                ) : null}
                {canOpenPage(ctx, "/caisse") ? (
                  <OpsLinkButton href={href("/caisse")} variant="secondary">
                    Caisse
                  </OpsLinkButton>
                ) : canOpenPage(ctx, "/terrain") ? (
                  <OpsLinkButton href={href("/terrain")} variant="secondary">
                    Écran vendeur
                  </OpsLinkButton>
                ) : null}
                {canOpenPage(ctx, "/ventes/nouvelle") ? (
                  <OpsLinkButton href={href("/ventes/nouvelle")} variant="primary">
                    Nouvelle pièce
                  </OpsLinkButton>
                ) : null}
              </>
            ) : null
          }
        />

        <OpsStatStrip
          items={[
            { label: "Chiffre d’affaires HT", value: dinars(ht), hint: `${sales.length} vente(s), avoirs déduits`, icon: "trend", tone: "violet" },
            ctx.canSeeMargins
              ? { label: "Marge brute", value: dinars(margin), hint: ht > 0 ? `${((margin * 100) / ht).toFixed(1).replace(".", ",")} % du CA` : "—", icon: "chart", tone: "emerald" }
              : { label: "Ventes", value: String(sales.length), hint: "Pièces de la période", icon: "cart", tone: "emerald" },
            { label: "Reste à encaisser", value: dinars(left), hint: "Sur les pièces de la période", icon: "wallet", tone: left > 0 ? "amber" : "slate", href: canOpenPage(ctx, "/echeances") ? href("/echeances") : undefined },
            { label: "BL à facturer", value: String(blToInvoice), hint: "Sans facture associée", icon: "file", tone: "sky" },
          ]}
        />

        <OpsTabs tabs={periodTabs(href("/ventes"), period, { kind: kind ?? undefined, channel: sp.channel, status: sp.status, activite: activity ?? undefined, vendeur: sellerFilter ?? undefined })} />
        {seesAll && sellerRows.length ? (
          <OpsTabs
            tabs={[
              { href: query({ vendeur: null, tournee: null }), label: "Tous les vendeurs", active: !sellerFilter },
              ...sellerRows
                .map((row) => ({ id: row.sellerUserId, count: row._count, name: sellerName(row.sellerUserId) }))
                .sort((a, b) => a.name.localeCompare(b.name, "fr"))
                .map((row) => ({ href: query({ vendeur: row.id, tournee: null }), label: row.name, active: sellerFilter === row.id, count: row.count })),
            ]}
          />
        ) : null}
        {sp.tournee ? (
          <p className="text-sm text-slate-600">
            Filtré sur une tournée : <b>{documents[0]?.tour?.name || "tournée"}</b> ·{" "}
            <Link href={query({ tournee: null })} className="font-semibold text-violet-700 hover:underline">
              voir toutes les tournées
            </Link>
          </p>
        ) : null}
        <OpsTabs
          tabs={[
            { href: `${href("/ventes")}?${new URLSearchParams({ periode: period, ...(kind ? { kind } : {}), ...(sellerFilter ? { vendeur: sellerFilter } : {}) })}`, label: "Toutes activités", active: !activity },
            ...ACTIVITIES.filter((item) => !ctx.activities.length || ctx.activities.includes(item.value)).map((item) => ({
              href: `${href("/ventes")}?${new URLSearchParams({ periode: period, activite: item.value, ...(kind ? { kind } : {}), ...(sellerFilter ? { vendeur: sellerFilter } : {}) })}`,
              label: item.short,
              active: activity === item.value,
            })),
          ]}
        />

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <OpsTabs
            tabs={[
              { href: query({ kind: "all" }), label: "Toutes", active: !kind },
              ...KINDS.map((item) => ({ href: query({ kind: item.value }), label: item.label, active: kind === item.value })),
            ]}
          />
          <RememberView name={VIEW_COOKIE} value={kind ?? "all"} />
          {canInvoiceBl && blGroups.length && (!kind || kind === "DELIVERY") ? (
            <OpsDrawer label={`Facturer des BL (${blToInvoice})`} title="Facturer plusieurs BL" description="Cochez les BL : une facture par client, qui reprend toutes leurs lignes et les paiements déjà reçus. Pas de nouvelle sortie de stock.">
              <OpsForm action={invoiceDeliveriesAction} submit="Créer les factures" pendingLabel="Facturation…">
                <BlPicker groups={blGroups} />
              </OpsForm>
            </OpsDrawer>
          ) : null}
        </div>

        <OpsDataTable
          title="Pièces de vente"
          empty="Aucune pièce pour ces filtres."
          rows={documents}
          searchPlaceholder="Numéro, client, vendeur, article…"
          search={(doc) => `${doc.number} ${doc.customer?.name || "comptoir"} ${sellerName(doc.sellerUserId)} ${doc.tour?.name || ""} ${doc.lines.map((line) => line.label).join(" ")}`}
          columns={[
            {
              key: "doc",
              header: "Pièce",
              cell: (doc) => (
                <div>
                  <Link href={`${href(`/ventes/${doc.id}/print`)}?vue=1`} className="font-semibold text-slate-900 hover:text-violet-700 hover:underline">
                    {doc.number}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {doc.createdAt.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" })} ·{" "}
                    {doc.createdAt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Tunis" })}
                  </p>
                </div>
              ),
            },
            {
              key: "customer",
              header: "Client",
              cell: (doc) => (
                <div>
                  <p className="text-slate-900">{doc.customer?.name || "Comptoir"}</p>
                  <p className="text-xs text-slate-400">{doc.lines.length} ligne(s)</p>
                </div>
              ),
            },
            {
              key: "seller",
              header: "Vendeur",
              cell: (doc) => (
                <div>
                  {seesAll ? (
                    <Link href={query({ vendeur: doc.sellerUserId, tournee: null })} className="text-slate-900 hover:text-violet-700 hover:underline">
                      {sellerName(doc.sellerUserId)}
                    </Link>
                  ) : (
                    <p className="text-slate-900">{sellerName(doc.sellerUserId)}</p>
                  )}
                  {doc.tourId && doc.tour ? (
                    <Link href={query({ vendeur: doc.sellerUserId, tournee: doc.tourId })} className="block text-xs text-slate-400 hover:text-violet-700 hover:underline">
                      {doc.tour.name}
                    </Link>
                  ) : null}
                </div>
              ),
            },
            {
              key: "type",
              header: "Type",
              cell: (doc) => (
                <div className="flex flex-wrap gap-1">
                  <OpsBadge tone={doc.kind === "AVOIR" ? "danger" : doc.kind === "INVOICE" ? "info" : "neutral"}>{documentKind(doc.kind)}</OpsBadge>
                  <OpsBadge>{saleChannel(doc.channel)}</OpsBadge>
                </div>
              ),
            },
            {
              key: "status",
              header: "Statut",
              cell: (doc) => (
                <OpsBadge tone={doc.status === "PAID" ? "good" : doc.status === "CANCELLED" ? "danger" : doc.status === "PARTIAL" ? "warn" : "neutral"}>
                  {documentStatus(doc.status)}
                </OpsBadge>
              ),
            },
            {
              key: "amount",
              header: "Montant TTC",
              className: "text-right",
              cell: (doc) => {
                const rest = Math.max(0, doc.totalMillimes - doc.paidMillimes)
                return (
                  <div className="text-right">
                    <p className={`font-semibold tabular-nums ${doc.kind === "AVOIR" ? "text-rose-600" : "text-slate-900"}`}>
                      {doc.kind === "AVOIR" ? "-" : ""}
                      {formatTnd(doc.totalMillimes)}
                    </p>
                    {rest > 0 && doc.status !== "CANCELLED" && doc.kind !== "AVOIR" ? (
                      <p className="text-xs font-medium text-amber-700">Reste {formatTnd(rest)}</p>
                    ) : null}
                  </div>
                )
              },
            },
            {
              key: "actions",
              header: "",
              className: "text-right",
              cell: (doc) => {
                const open = doc.status !== "PAID" && doc.status !== "CANCELLED" && doc.kind !== "AVOIR"
                return (
                  <div className="flex flex-nowrap justify-end gap-1">
                    <Link href={`${href(`/ventes/${doc.id}/print`)}?vue=1`} className={ICON_BUTTON} title="Afficher" aria-label="Afficher">
                      <Eye className="h-4 w-4" />
                    </Link>
                    <Link href={href(`/ventes/${doc.id}/print`)} className={ICON_BUTTON} title="Imprimer" aria-label="Imprimer">
                      <Printer className="h-4 w-4" />
                    </Link>
                    {doc.kind !== "AVOIR" && doc.status !== "CANCELLED" && canOpenPage(ctx, "/ventes/avoir") ? (
                      <Link href={`${href("/ventes/avoir")}?source=${doc.id}`} className={ICON_BUTTON} title="Retour / avoir sur cette pièce" aria-label="Retour / avoir sur cette pièce">
                        <Undo2 className="h-4 w-4" />
                      </Link>
                    ) : null}
                    {open && (ctx.canSell || ctx.canCash) ? (
                      <OpsDrawer
                        label="Encaisser"
                        iconOnly="wallet"
                        variant="secondary"
                        title={`Encaisser ${doc.number}`}
                        description={`${doc.customer?.name || "Comptoir"} · reste ${formatTnd(Math.max(0, doc.totalMillimes - doc.paidMillimes))}`}
                      >
                        {doc.payments.length ? (
                          <ul className="mb-4 space-y-1 rounded-xl bg-slate-50 p-3 text-sm">
                            {doc.payments.map((payment) => (
                              <li key={payment.id} className="flex justify-between">
                                <span className="text-slate-500">{paymentMethod(payment.method)}</span>
                                <span className="font-medium tabular-nums">{formatTnd(payment.amountMillimes)}</span>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {expectedWithholding(doc) > 0 ? (
                          <div className="mb-5 space-y-3 rounded-2xl bg-violet-50/70 p-4 ring-1 ring-violet-100">
                            <p className="text-sm font-semibold text-slate-900">Retenue à la source du client</p>
                            <p className="text-xs leading-5 text-slate-600">
                              Ce client retient {formatTnd(expectedWithholding(doc))} et paie le reste. Enregistrez la retenue avec le n° du certificat qu’il vous remet :
                              la facture est soldée d’autant, sans faux impayé.
                            </p>
                            <OpsForm action={paymentAction} submit="Enregistrer la retenue">
                              <input type="hidden" name="documentId" value={doc.id} />
                              <input type="hidden" name="method" value="WITHHOLDING" />
                              <FieldGrid>
                                <Field label="Montant retenu (TND)">
                                  <input name="amount" required inputMode="decimal" defaultValue={(expectedWithholding(doc) / 1000).toFixed(3)} className={fieldClass} />
                                </Field>
                                <Field label="N° du certificat" hint="Vide = certificat à réclamer">
                                  <input name="reference" className={fieldClass} />
                                </Field>
                              </FieldGrid>
                            </OpsForm>
                          </div>
                        ) : null}
                        <OpsForm action={paymentAction} submit="Enregistrer le paiement">
                          <input type="hidden" name="documentId" value={doc.id} />
                          <FieldGrid>
                            <Field label="Montant (TND)">
                              <input
                                name="amount"
                                required
                                inputMode="decimal"
                                defaultValue={(Math.max(0, doc.totalMillimes - doc.paidMillimes - expectedWithholding(doc)) / 1000).toFixed(3)}
                                className={fieldClass}
                              />
                            </Field>
                            <Field label="Mode">
                              <select name="method" className={fieldClass}>
                                <option value="CASH">Espèces</option>
                                <option value="CHECK">Chèque</option>
                                <option value="TRAITE">Traite</option>
                                <option value="TRANSFER">Virement</option>
                              </select>
                            </Field>
                            <Field label="Échéance">
                              <input name="dueDate" type="date" className={fieldClass} />
                            </Field>
                            <Field label="Banque / numéro">
                              <input name="reference" className={fieldClass} />
                            </Field>
                          </FieldGrid>
                        </OpsForm>
                      </OpsDrawer>
                    ) : null}
                    {doc.kind === "DELIVERY" && doc.status !== "CANCELLED" && canInvoiceBl && !invoicedBl.has(doc.id) ? (
                      <OpsDrawer label="Facturer ce BL" iconOnly="file-text" variant="secondary" title={`Facturer le BL ${doc.number}`} description="Crée la facture à partir du BL, sans nouvelle sortie de stock.">
                        <OpsForm action={invoiceFromDeliveryAction} submit="Créer la facture" pendingLabel="Facturation…">
                          <input type="hidden" name="documentId" value={doc.id} />
                        </OpsForm>
                      </OpsDrawer>
                    ) : null}
                    {doc.status !== "CANCELLED" && ctx.canCancel ? (
                      doc.kind === "INVOICE" ? (
                        <OpsDangerSubmit iconOnly action={cancelSaleAction} id={doc.id} label="Annuler par un avoir" confirm={`Une facture ne s’annule pas : créer un avoir total pour ${doc.number} ? La marchandise revient en stock et le client est crédité.`} />
                      ) : doc.kind === "AVOIR" ? null : (
                        <OpsDangerSubmit iconOnly action={cancelSaleAction} id={doc.id} label="Annuler" confirm={`Annuler ${doc.number} ? La marchandise revient en stock et les écritures sont contrepassées.`} />
                      )
                    ) : null}
                  </div>
                )
              },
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
