import { SALE_STATUSES } from "@/lib/ops/customer-health"
import { IfPage } from "@/app/ops/_components/if-page"
import { canOpenPage } from "@/lib/ops/pages"
import { guardPage } from "@/lib/ops/guard"
import { SearchSelect } from "@/app/ops/_components/search-select"
import { headers } from "next/headers"
import { Phone } from "lucide-react"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing, loadCatalog } from "@/lib/ops/queries"
import { CUSTOMER_TYPES } from "@/lib/ops/customer-types"
import { visitStatus, coverageSummary } from "@/lib/ops/coverage"
import { formatBp, tnMonthKey, tnMonthRange } from "@/lib/ops/live"
import { formatTnd } from "@/lib/ops/money"
import { OpsMissing } from "../_components/shell"
import { OpsDataTable } from "../_components/data-table"
import { Field, FieldGrid, OpsForm, fieldClass } from "../_components/form"
import { OpsDrawer } from "../_components/drawer"
import { GpsFields } from "../_components/gps-fields"
import { CustomerTypeBadge, CustomerTypeOptions } from "../_components/customer-type"
import { PartyDocsFields, PartyIdentityFields, type PartyDoc } from "../_components/party-fields"
import { PartyScan } from "../_components/party-scan"
import { OpsBadge, OpsLinkButton, OpsPageHeader, OpsPanel, OpsStatStrip, OpsTabs } from "../_components/ui"
import { OpsRowActions, OpsDangerSubmit } from "../_components/row-actions"
import { customerAction, deleteCustomerAction, updateCustomerAction } from "@/app/actions/ops"
import { stopVisitRuleAction, visitRuleAction } from "@/app/actions/ops-field"
import { cadenceLabel } from "@/lib/ops/visits"
import { prisma } from "@/lib/prisma"
import { invoicedDeliveryRows } from "@/lib/ops/invoiced"


function dinars(millimes: number) {
  return `${Math.round(millimes / 1000).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TND`
}

type Zone = { id: string; city: string; name: string; governorate: string | null; delegation: string | null }

function zoneLabel(zone: Zone) {
  return [zone.governorate, zone.delegation || zone.city, zone.name].filter(Boolean).join(" › ")
}

function CustomerFields({
  zones,
  row,
  docs,
  docHref,
  canCredit,
}: {
  canCredit: boolean
  zones: Zone[]
  docs?: PartyDoc[]
  docHref: (id: string) => string
  row?: {
    firstName: string | null
    lastName: string | null
    nickname: string | null
    cin: string | null
    rne: string | null
    governorate: string | null
    delegation: string | null
    profileStatus: string
    withholdingApplies: boolean
    name: string
    phone: string | null
    city: string | null
    category: string
    taxId: string | null
    creditLimitMillimes: number
    paymentDays: number
    rating: number
    visitEveryDays: number
    address: string | null
    zoneId: string | null
    lat: number | null
    lng: number | null
    saleStatus?: string
    alertNote?: string | null
  }
}) {
  return (
    <>
      <PartyScan target="client" docs={docs} />
      <FieldGrid>
        <Field label="Nom du point de vente">
          <input name="name" required defaultValue={row?.name} className={fieldClass} placeholder="Épicerie …" />
        </Field>
        <Field label="Téléphone">
          <input name="phone" inputMode="tel" defaultValue={row?.phone || ""} className={fieldClass} placeholder="+216 …" />
        </Field>
        <Field label="Localité">
          <input name="city" defaultValue={row?.city || ""} className={fieldClass} />
        </Field>
        <Field label="Type de client">
          <select name="category" defaultValue={row?.category || "EPICERIE"} className={fieldClass}>
            <CustomerTypeOptions />
          </select>
        </Field>
        <Field label="Secteur">
          <select name="zoneId" defaultValue={row?.zoneId || ""} className={fieldClass}>
            <option value="">Sans secteur</option>
            {zones.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zoneLabel(zone)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Matricule fiscal">
          <input name="taxId" defaultValue={row?.taxId || ""} className={fieldClass} />
        </Field>
      </FieldGrid>
      {canCredit ? <input type="hidden" name="withholdingField" value="1" /> : null}
      <label className="flex cursor-pointer items-start gap-3 rounded-xl p-3 text-sm ring-1 ring-inset ring-slate-200 has-[:checked]:bg-violet-50 has-[:checked]:ring-violet-300">
        <input type="checkbox" name="withholdingApplies" value="1" defaultChecked={row?.withholdingApplies ?? false} disabled={!canCredit} className="mt-0.5 h-4 w-4 accent-violet-600" />
        <span>
          <span className="font-medium text-slate-900">Ce client retient la retenue à la source</span>
          <span className="block text-xs text-slate-500">Sociétés et administrations : la facture affiche le net à payer, l’encaissement enregistre la retenue et son certificat.</span>
        </span>
      </label>
      <Field label="Adresse ou repère">
        <input name="address" defaultValue={row?.address || ""} className={fieldClass} />
      </Field>
      <PartyIdentityFields row={row} showStatus={Boolean(row)} />
      <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Crédit et visites</p>
      <FieldGrid>
        <Field label="Plafond de crédit (TND)" hint={canCredit ? "0 = pas de plafond" : "Modifiable avec le droit « Plafond et délai de crédit »"}>
          <input name="creditLimit" inputMode="decimal" disabled={!canCredit} defaultValue={row ? (row.creditLimitMillimes / 1000).toString() : "0"} className={`${fieldClass} disabled:bg-slate-100 disabled:text-slate-500`} />
        </Field>
        <Field label="Délai de paiement (jours)">
          <input name="paymentDays" type="number" disabled={!canCredit} defaultValue={row?.paymentDays ?? 7} className={`${fieldClass} disabled:bg-slate-100 disabled:text-slate-500`} />
        </Field>
        <Field label="Passage tous les (jours)">
          <input name="visitEveryDays" type="number" defaultValue={row?.visitEveryDays ?? 7} className={fieldClass} />
        </Field>
        <Field label="Note du client (1 à 5)">
          <input name="rating" type="number" min={1} max={5} defaultValue={row?.rating ?? 3} className={fieldClass} />
        </Field>
      </FieldGrid>
      {canCredit ? (
        <>
          <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Consigne au vendeur</p>
          <Field label="Statut commercial" hint="Comptant seulement : ni crédit, ni chèque, ni traite. Bloqué : aucune vente, le vendeur passe seulement encaisser.">
            <select name="saleStatus" defaultValue={row?.saleStatus || "NORMAL"} className={fieldClass}>
              {SALE_STATUSES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Conseil ou motif (montré au vendeur)" hint="Ex. « Chèque impayé en octobre : pas de crédit ». Obligatoire si la vente est bloquée.">
            <textarea name="alertNote" rows={2} maxLength={500} defaultValue={row?.alertNote || ""} className={fieldClass} />
          </Field>
        </>
      ) : null}
      <GpsFields lat={row?.lat} lng={row?.lng} />
      <PartyDocsFields docs={docs} docHref={docHref} />
    </>
  )
}

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await guardPage("/clients")
  const ctx = await getOpsContext()
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  const sp = await searchParams
  try {
    const catalog = await loadCatalog(ctx)
    const ids = catalog.customers.map((customer) => customer.id)
    const month = tnMonthRange(tnMonthKey())
    const [rules, openDocs, invoicedBl, buyers, partyDocs] = await Promise.all([
      prisma.opsVisitRule.findMany({
        where: { active: true, customerId: { in: ids } },
        include: { customer: true, product: true },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.opsDocument.findMany({
        where: { customerId: { in: ids }, status: { in: ["CONFIRMED", "PARTIAL"] }, kind: { not: "AVOIR" } },
        select: { id: true, kind: true, customerId: true, totalMillimes: true, paidMillimes: true, dueDate: true },
      }),
      invoicedDeliveryRows(),
      prisma.opsDocument.findMany({
        where: { customerId: { in: ids }, createdAt: { gte: month.from, lt: month.to }, status: { not: "CANCELLED" }, kind: { not: "AVOIR" } },
        select: { customerId: true },
        distinct: ["customerId"],
      }),
      prisma.opsPartyDocument
        .findMany({
          where: { customerId: { in: ids } },
          select: { id: true, customerId: true, kind: true, contentType: true, createdAt: true },
          orderBy: { createdAt: "asc" },
        })
        .catch(() => [] as Array<PartyDoc & { customerId: string | null }>),
    ])
    const docsOf = (id: string) => partyDocs.filter((doc) => doc.customerId === id)
    const docHref = (id: string) => `/api/ops/party-docs/${id}`
    const toComplete = catalog.customers.filter((customer) => customer.profileStatus === "A_COMPLETER")

    const invoiced = new Set(invoicedBl.map((row) => row.sourceDocumentId))
    const now = new Date()
    const debt = new Map<string, { due: number; late: number }>()
    for (const doc of openDocs) {
      if (!doc.customerId || (doc.kind === "DELIVERY" && invoiced.has(doc.id))) continue
      const left = Math.max(0, doc.totalMillimes - doc.paidMillimes)
      const row = debt.get(doc.customerId) ?? { due: 0, late: 0 }
      row.due += left
      if (doc.dueDate && doc.dueDate < now) row.late += left
      debt.set(doc.customerId, row)
    }
    const totalDue = [...debt.values()].reduce((sum, row) => sum + row.due, 0)
    const totalLate = [...debt.values()].reduce((sum, row) => sum + row.late, 0)
    const coverage = coverageSummary(catalog.customers, now)

    const canWrite = ctx.canSell || ctx.seeAllClients
    const canDelete = ctx.canSettings || ctx.seeAllClients
    const presentTypes = CUSTOMER_TYPES.filter((type) => catalog.customers.some((customer) => customer.category === type.value))
    const dossier = sp.vue === "a-completer"
    const cat = !dossier && presentTypes.some((item) => item.value === sp.cat) ? sp.cat : ""
    const rows = dossier ? toComplete : cat ? catalog.customers.filter((customer) => customer.category === cat) : catalog.customers
    const tabHref = (value: string) => (value ? `${href("/clients")}?cat=${value}` : href("/clients"))

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="users"
          eyebrow="Portefeuille"
          title="Clients"
          description="Vos points de vente : contact, crédit, rythme de passage et position GPS."
          actions={
            <>
              <IfPage path="/carte"><OpsLinkButton href={href("/carte")}>Voir sur la carte</OpsLinkButton></IfPage>
              {canWrite ? (
                <OpsDrawer
                  label="Rythme de passage"
                  variant="secondary"
                  title="Rythme de passage demandé"
                  description="Un client peut demander un passage chaque lundi, toutes les deux semaines ou tous les N jours, pour un article précis ou toute la visite."
                >
                  <OpsForm action={visitRuleAction} submit="Enregistrer le rythme">
                    <Field label="Client">
                      <SearchSelect name="customerId" options={catalog.customers.map((customer) => ({ value: customer.id, label: `${customer.name}` }))} required />
                    </Field>
                    <Field label="Article (optionnel)">
                      <SearchSelect name="productId" options={catalog.products.map((product) => ({ value: product.id, label: `${product.name}` }))} defaultValue="" emptyLabel="Toute la visite" />
                    </Field>
                    <FieldGrid>
                      <Field label="Rythme">
                        <select name="cadence" className={fieldClass}>
                          <option value="WEEKDAY">Un jour fixe par semaine</option>
                          <option value="BIWEEKLY">Toutes les deux semaines</option>
                          <option value="EVERY_N_DAYS">Tous les N jours</option>
                        </select>
                      </Field>
                      <Field label="Jour">
                        <select name="weekday" className={fieldClass} defaultValue="1">
                          {["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"].map((day, index) => (
                            <option key={day} value={index + 1}>
                              {day}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Tous les N jours">
                        <input name="everyDays" type="number" min={1} defaultValue={7} className={fieldClass} />
                      </Field>
                      <Field label="Quantité habituelle">
                        <input name="qty" type="number" min={1} className={fieldClass} />
                      </Field>
                    </FieldGrid>
                  </OpsForm>
                </OpsDrawer>
              ) : null}
              {canWrite ? (
                <OpsDrawer label="Nouveau client" title="Nouveau point de vente" description="Sur place, touchez « Ma position » pour enregistrer le GPS.">
                  <OpsForm action={customerAction} submit="Créer le client" pendingLabel="Création…">
                    <CustomerFields zones={catalog.zones} docHref={docHref} canCredit={ctx.canCustomerCredit} />
                  </OpsForm>
                </OpsDrawer>
              ) : null}
            </>
          }
        />

        <OpsStatStrip
          items={[
            { label: "Clients actifs", value: String(catalog.customers.length), hint: `${presentTypes.length} type(s) de clients`, icon: "users", tone: "violet" },
            { label: "Crédits en cours", value: dinars(totalDue), hint: totalLate > 0 ? `dont ${dinars(totalLate)} en retard` : "Aucun retard", icon: "wallet", tone: totalLate > 0 ? "rose" : "amber", href: canOpenPage(ctx, "/echeances") ? href("/echeances") : undefined },
            { label: "Visités à temps", value: formatBp(coverage.coverageBp), hint: `${coverage.overdue} en retard · ${coverage.never} jamais`, icon: "pin", tone: "emerald", href: canOpenPage(ctx, "/tournees") ? href("/tournees") : undefined },
            { label: "Ont acheté ce mois", value: formatBp(catalog.customers.length ? Math.round((buyers.length * 10_000) / catalog.customers.length) : 0), hint: `${buyers.length} client(s)`, icon: "cart", tone: "sky" },
          ]}
        />

        <OpsTabs
          tabs={[
            { href: tabHref(""), label: "Tous", active: !cat && !dossier, count: catalog.customers.length },
            ...(toComplete.length || dossier
              ? [{ href: `${href("/clients")}?vue=a-completer`, label: "Dossiers à compléter", active: dossier, count: toComplete.length }]
              : []),
            ...presentTypes.map((item) => ({
              href: tabHref(item.value),
              label: item.plural,
              active: cat === item.value,
              count: catalog.customers.filter((customer) => customer.category === item.value).length,
            })),
          ]}
        />

        <OpsDataTable
          title="Fiches clients"
          empty="Aucun client dans votre périmètre. Créez le premier avec « Nouveau client »."
          rows={rows}
          searchPlaceholder="Nom, surnom, gérant, matricule, CIN, téléphone, délégation…"
          search={(row) =>
            [row.name, row.nickname, row.firstName, row.lastName, row.city, row.delegation, row.governorate, row.phone, row.zone?.name, row.taxId, row.cin, row.rne]
              .filter(Boolean)
              .join(" ")
          }
          columns={[
            {
              key: "name",
              header: "Client",
              cell: (row) => (
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">
                    {row.name}
                    {row.nickname ? <span className="font-normal text-slate-500"> « {row.nickname} »</span> : null}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <CustomerTypeBadge value={row.category} />
                    {row.saleStatus === "BLOCKED" ? <OpsBadge tone="danger">Vente bloquée</OpsBadge> : row.saleStatus === "CASH_ONLY" ? <OpsBadge tone="warn">Comptant seulement</OpsBadge> : null}
                    {row.alertNote ? <OpsBadge tone="warn">Consigne</OpsBadge> : null}
                    {row.profileStatus === "A_COMPLETER" ? (
                      <OpsBadge tone="warn">Dossier à compléter{docsOf(row.id).length ? ` · ${docsOf(row.id).length} pièce(s)` : ""}</OpsBadge>
                    ) : null}
                    {row.phone ? (
                      <a href={`tel:${row.phone}`} className="inline-flex items-center gap-1 text-xs font-medium text-violet-700 hover:underline">
                        <Phone className="h-3 w-3" />
                        {row.phone}
                      </a>
                    ) : null}
                  </div>
                </div>
              ),
            },
            {
              key: "city",
              header: "Lieu",
              cell: (row) => (
                <div>
                  <p>{row.delegation || row.city || row.zone?.city || "—"}</p>
                  <p className="text-xs text-slate-400">
                    {[row.governorate || row.zone?.governorate, row.zone?.name, row.lat != null ? null : "GPS à compléter"].filter(Boolean).join(" · ") || "GPS ok"}
                  </p>
                </div>
              ),
            },
            {
              key: "debt",
              header: "Doit",
              cell: (row) => {
                const d = debt.get(row.id)
                if (!d || d.due <= 0) return <OpsBadge tone="good">À jour</OpsBadge>
                const over = row.creditLimitMillimes > 0 && d.due > row.creditLimitMillimes
                return (
                  <div>
                    <OpsBadge tone={d.late > 0 || over ? "danger" : "warn"}>{formatTnd(d.due)}</OpsBadge>
                    {d.late > 0 ? <p className="mt-1 text-xs text-rose-600">{formatTnd(d.late)} en retard</p> : null}
                    {over ? <p className="mt-1 text-xs text-rose-600">Plafond dépassé</p> : null}
                  </div>
                )
              },
            },
            {
              key: "visit",
              header: "Visite",
              cell: (row) => {
                const status = visitStatus(row, now)
                return <OpsBadge tone={status.tone}>{status.label}</OpsBadge>
              },
            },
            {
              key: "actions",
              header: "",
              className: "text-right",
              cell: (row) =>
                canWrite ? (
                  <div className="flex justify-end">
                    <OpsRowActions
                      editTitle={`Modifier ${row.name}`}
                      editContent={
                        <OpsForm action={updateCustomerAction} submit="Enregistrer" pendingLabel="Mise à jour…">
                          <input type="hidden" name="id" value={row.id} />
                          <CustomerFields zones={catalog.zones} row={row} docs={docsOf(row.id)} docHref={docHref} canCredit={ctx.canCustomerCredit} />
                        </OpsForm>
                      }
                      extra={
                        ctx.canSell && canOpenPage(ctx, "/terrain") ? (
                          <OpsLinkButton href={`${href("/terrain")}?client=${row.id}`} size="sm" variant="primary">
                            Vendre
                          </OpsLinkButton>
                        ) : null
                      }
                      dangerAction={
                        canDelete ? (
                          <OpsDangerSubmit action={deleteCustomerAction} id={row.id} label="Désactiver" confirm={`Désactiver ${row.name} ?`} />
                        ) : null
                      }
                    />
                  </div>
                ) : (
                  <span className="text-xs text-slate-400">Lecture seule</span>
                ),
            },
          ]}
        />

        <OpsPanel title="Rythmes de passage" description="Clients qui demandent un passage régulier." icon="calendar" tone="sky" flush>
          {rules.length === 0 ? (
            <p className="px-5 pb-6 text-sm text-slate-500">Aucun rythme. Utilisez « Rythme de passage » en haut de la page.</p>
          ) : (
            <ul className="divide-y divide-slate-100 border-t border-slate-100">
              {rules.map((rule) => (
                <li key={rule.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{rule.customer.name}</p>
                    <p className="text-slate-500">
                      {cadenceLabel(rule)}
                      {rule.product ? ` · ${rule.product.name}` : ""}
                      {rule.qty ? ` × ${rule.qty}` : ""}
                    </p>
                  </div>
                  {canWrite ? <OpsDangerSubmit action={stopVisitRuleAction} id={rule.id} label="Retirer" confirm="Retirer ce rythme de passage ?" /> : null}
                </li>
              ))}
            </ul>
          )}
        </OpsPanel>
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
