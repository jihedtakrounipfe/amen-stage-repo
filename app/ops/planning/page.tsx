import { IfPage } from "@/app/ops/_components/if-page"
import { guardPage } from "@/lib/ops/guard"
import Link from "next/link"
import { headers } from "next/headers"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { prisma } from "@/lib/prisma"
import { suggestVisits, tunisDay, weekDays } from "@/lib/ops/planning"
import { addVisitPlanAction, importAiCalendarAction, removeVisitPlanAction } from "@/app/actions/ops-planning"
import { Field, FieldGrid, OpsForm, fieldClass } from "../_components/form"
import { OpsBadge, OpsPageHeader, OpsPanel } from "../_components/ui"
import { OpsDangerSubmit } from "../_components/row-actions"
import { SearchSelect } from "../_components/search-select"

const DAY = 86_400_000
const dayTitle = (day: string, style: "long" | "short" = "long") =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("fr-FR", style === "long" ? { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" } : { weekday: "short", day: "numeric", timeZone: "UTC" })

/**
 * Planning des visites : la direction choisit un vendeur et un jour, voit les clients que l'application conseille
 * (retard de visite, client qui n'achète plus, créance échue, gros client) et les lui propose.
 * Le vendeur les retrouve en tête de « Ma journée ».
 */
export default async function PlanningPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await guardPage("/planning")
  const ctx = await getOpsContext()
  if (!ctx.canPlanning) return <p className="text-sm text-slate-600">Réservé à la direction commerciale (droit « Planifier les visites »).</p>
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  const sp = await searchParams

  const vans = await prisma.opsLocation.findMany({ where: { kind: "VAN", active: true, sellerUserId: { not: null } }, select: { name: true, sellerUserId: true }, orderBy: { name: "asc" } })
  const sellerIds = [...new Set(vans.map((van) => van.sellerUserId as string))]
  const sellers = await prisma.user.findMany({ where: { id: { in: sellerIds } }, select: { id: true, name: true, email: true } })
  const sellerName = (id: string) => sellers.find((row) => row.id === id)?.name || sellers.find((row) => row.id === id)?.email || "Vendeur"
  if (!sellers.length) {
    return (
      <div className="space-y-6">
        <OpsPageHeader icon="calendar" eyebrow="Pilotage" title="Planning des visites" description="Proposer aux vendeurs les clients à voir chaque jour." />
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Aucune voiture n’a de vendeur attribué : attribuez-les dans Utilisateurs → Voitures.</p>
      </div>
    )
  }
  const seller = sellers.some((row) => row.id === sp.vendeur) ? (sp.vendeur as string) : sellers[0].id
  const today = tunisDay()
  const asked = sp.jour && /^\d{4}-\d{2}-\d{2}$/.test(sp.jour) ? sp.jour : today
  const days = weekDays(asked)
  const day = days.includes(asked) ? asked : days[0]
  const link = (change: Record<string, string>) => `${href("/planning")}?${new URLSearchParams({ vendeur: seller, jour: day, ...change })}`
  const shift = (weeks: number) => new Date(new Date(`${days[0]}T12:00:00Z`).getTime() + weeks * 7 * DAY).toISOString().slice(0, 10)

  const [plans, suggestions, customers, lastAi] = await Promise.all([
    prisma.opsVisitPlan.findMany({ where: { sellerUserId: seller, day: { in: days } }, orderBy: [{ priority: "asc" }, { createdAt: "asc" }] }),
    day >= today ? suggestVisits(seller, day, 30) : Promise.resolve([]),
    prisma.opsCustomer.findMany({ where: { active: true }, select: { id: true, name: true, delegation: true, city: true }, orderBy: { name: "asc" } }),
    prisma.opsAiReport.findFirst({ where: { kind: "CALENDRIER" }, orderBy: { createdAt: "desc" }, select: { id: true, createdAt: true } }),
  ])
  const customerById = new Map(customers.map((row) => [row.id, row]))
  const dayPlans = plans.filter((row) => row.day === day)
  // Fait ou pas : visite pointée ou vente du vendeur chez ce client ce jour-là.
  const from = new Date(`${day}T00:00:00+01:00`)
  const to = new Date(from.getTime() + DAY)
  const [stops, sales] = await Promise.all([
    prisma.opsTourStop.findMany({ where: { visitedAt: { gte: from, lt: to }, tour: { sellerUserId: seller }, customerId: { in: dayPlans.map((row) => row.customerId) } }, select: { customerId: true, outcome: true } }),
    prisma.opsDocument.findMany({ where: { createdAt: { gte: from, lt: to }, sellerUserId: seller, customerId: { in: dayPlans.map((row) => row.customerId) }, status: { not: "CANCELLED" } }, select: { customerId: true } }),
  ])
  const done = (customerId: string) => (sales.some((row) => row.customerId === customerId) ? "vente" : stops.find((row) => row.customerId === customerId)?.outcome ? "visité" : null)
  const plannedIds = new Set(dayPlans.map((row) => row.customerId))

  return (
    <div className="space-y-5">
      <OpsPageHeader icon="calendar" eyebrow="Pilotage" title="Planning des visites" description="Choisissez un vendeur et un jour : l’application propose les clients à voir, vous validez. Le vendeur les retrouve en tête de « Ma journée »." />

      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {sellers.map((row) => (
          <Link key={row.id} href={`${href("/planning")}?${new URLSearchParams({ vendeur: row.id, jour: day })}`} className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold ${row.id === seller ? "bg-violet-600 text-white" : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200"}`}>
            {row.name || row.email}
            <span className="ml-1 font-normal opacity-70">{vans.find((van) => van.sellerUserId === row.id)?.name}</span>
          </Link>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <Link href={link({ jour: shift(-1) })} className="rounded-xl bg-white px-3 py-2 text-sm font-semibold text-slate-600 ring-1 ring-inset ring-slate-200" aria-label="Semaine précédente">
          ←
        </Link>
        <div className="grid min-w-0 flex-1 grid-cols-6 gap-1">
          {days.map((item) => {
            const count = plans.filter((row) => row.day === item).length
            return (
              <Link key={item} href={link({ jour: item })} className={`rounded-xl px-1 py-1.5 text-center text-xs ${item === day ? "bg-violet-600 text-white" : item < today ? "bg-slate-50 text-slate-400" : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200"}`}>
                <span className="block font-semibold capitalize">{dayTitle(item, "short")}</span>
                <span className="block opacity-80">{count ? `${count} client(s)` : "—"}</span>
              </Link>
            )
          })}
        </div>
        <Link href={link({ jour: shift(1) })} className="rounded-xl bg-white px-3 py-2 text-sm font-semibold text-slate-600 ring-1 ring-inset ring-slate-200" aria-label="Semaine suivante">
          →
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <OpsPanel title={`${sellerName(seller)} · ${dayTitle(day)}`} description={dayPlans.length ? `${dayPlans.length} client(s) proposé(s)` : "Rien de proposé pour ce jour"} icon="calendar" flush>
          <ul className="divide-y divide-slate-100">
            {dayPlans.map((row) => {
              const customer = customerById.get(row.customerId)
              const status = done(row.customerId)
              return (
                <li key={row.id} className="flex items-start justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                      {customer?.name ?? "Client"}
                      {row.priority === "haute" ? <OpsBadge tone="danger">prioritaire</OpsBadge> : null}
                      {row.source === "IA" ? <OpsBadge tone="accent">IA</OpsBadge> : null}
                      {status ? <OpsBadge tone="good">{status}</OpsBadge> : null}
                    </p>
                    <p className="text-xs text-slate-500">{[customer?.delegation || customer?.city, row.note].filter(Boolean).join(" · ")}</p>
                  </div>
                  {day >= today && !status ? <OpsDangerSubmit action={removeVisitPlanAction} id={row.id} label="Retirer" confirm="Retirer ce client du planning ?" /> : null}
                </li>
              )
            })}
            {!dayPlans.length ? <li className="px-5 py-4 text-sm text-slate-500">Ajoutez des clients à droite (ou en dessous sur téléphone).</li> : null}
          </ul>
        </OpsPanel>

        {day >= today ? (
          <div className="space-y-4">
            <OpsPanel title="Conseillés par l’application" description="Classés par urgence : visite en retard, client qui n’achète plus, créance échue, poids du client." icon="sparkles">
              {suggestions.length ? (
                <OpsForm action={addVisitPlanAction} submit="Proposer les clients cochés" resetOnSuccess={false}>
                  <input type="hidden" name="day" value={day} />
                  <input type="hidden" name="sellerUserId" value={seller} />
                  <ul className="max-h-[50vh] space-y-1 overflow-y-auto pr-1">
                    {suggestions.map((row) => (
                      <li key={row.customerId}>
                        <label className="flex cursor-pointer items-start gap-3 rounded-xl p-2 ring-1 ring-inset ring-slate-200 has-[:checked]:bg-violet-50 has-[:checked]:ring-violet-300">
                          <input type="checkbox" name="customerId" value={row.customerId} defaultChecked={row.priority === "haute" && !plannedIds.has(row.customerId)} className="mt-1 h-4 w-4 accent-violet-600" />
                          <span className="min-w-0">
                            <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                              {row.name}
                              {row.priority === "haute" ? <OpsBadge tone="danger">urgent</OpsBadge> : null}
                            </span>
                            <span className="block text-xs text-slate-500">{[row.place, row.reason].filter(Boolean).join(" · ")}</span>
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                  <FieldGrid>
                    <Field label="Consigne au vendeur (facultatif)">
                      <input name="note" maxLength={191} className={fieldClass} placeholder="Encaisser la traite, présenter la promo…" />
                    </Field>
                    <Field label="Priorité">
                      <select name="priority" className={fieldClass} defaultValue="normale">
                        <option value="normale">Normale</option>
                        <option value="haute">Prioritaire</option>
                      </select>
                    </Field>
                  </FieldGrid>
                </OpsForm>
              ) : (
                <p className="text-sm text-slate-500">Aucun client à conseiller pour ce vendeur (clients non attribués ?).</p>
              )}
            </OpsPanel>
            <OpsPanel title="Ajouter un autre client" icon="users">
              <OpsForm action={addVisitPlanAction} submit="Ajouter au planning">
                <input type="hidden" name="day" value={day} />
                <input type="hidden" name="sellerUserId" value={seller} />
                <Field label="Client">
                  <SearchSelect name="oneCustomerId" required options={customers.filter((row) => !plannedIds.has(row.id)).map((row) => ({ value: row.id, label: row.name, hint: row.delegation || row.city }))} placeholder="Chercher un client…" />
                </Field>
                <FieldGrid>
                  <Field label="Consigne">
                    <input name="note" maxLength={191} className={fieldClass} />
                  </Field>
                  <Field label="Priorité">
                    <select name="priority" className={fieldClass} defaultValue="normale">
                      <option value="normale">Normale</option>
                      <option value="haute">Prioritaire</option>
                    </select>
                  </Field>
                </FieldGrid>
              </OpsForm>
            </OpsPanel>
            <OpsPanel title="Calendrier de l’IA" description={lastAi ? `Dernier calendrier du ${lastAi.createdAt.toLocaleDateString("fr-FR")} : ses jours à venir sont ajoutés pour chaque voiture.` : "Lancez d’abord Conseiller IA → Calendrier de visites."} icon="sparkles">
              {lastAi ? (
                <OpsForm action={importAiCalendarAction} submit="Reprendre le calendrier IA" tone="neutral">
                  <input type="hidden" name="reportId" value={lastAi.id} />
                </OpsForm>
              ) : (
                <IfPage path="/conseiller">
                  <Link href={href("/conseiller?vue=calendrier")} className="text-sm font-semibold text-violet-700">
                    Ouvrir le Conseiller IA →
                  </Link>
                </IfPage>
              )}
            </OpsPanel>
          </div>
        ) : (
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">Jour passé : le planning ne se modifie plus, il sert de bilan (visité / vente).</p>
        )}
      </div>
    </div>
  )
}
