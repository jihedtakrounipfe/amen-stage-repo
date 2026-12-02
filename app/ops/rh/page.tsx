import { guardPage } from "@/lib/ops/guard"
import { SearchSelect } from "@/app/ops/_components/search-select"
import { headers } from "next/headers"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing, loadHr } from "@/lib/ops/queries"
import { formatTnd } from "@/lib/ops/money"
import { tnMonthKey } from "@/lib/ops/live"
import { OpsMissing } from "../_components/shell"
import { Field, FieldGrid, OpsForm, fieldClass } from "../_components/form"
import { OpsDrawer } from "../_components/drawer"
import { OpsDataTable } from "../_components/data-table"
import { OpsRowActions } from "../_components/row-actions"
import { OpsAvatar, OpsBadge, OpsPageHeader, OpsStatStrip, OpsTabs } from "../_components/ui"
import { ContractFields } from "../_components/contract-fields"
import { CONTRACT_TYPES } from "@/lib/ops/contracts"
import {
  bonusMonthAction,
  closeExitSettlementAction,
  decideLeaveAction,
  employeeAction,
  leaveRequestAction,
  payExtraAction,
  payslipAction,
  resignEmployeeAction,
  updateEmployeeAction,
  validateBonusAction,
  validatePayslipAction,
} from "@/app/actions/ops"

const LEAVE_KIND: Record<string, string> = {
  ANNUAL: "Congé annuel",
  SICK: "Maladie",
  UNPAID: "Sans solde",
  SPECIAL: "Exceptionnel",
  MATERNITY: "Maternité / parental",
}
const LEAVE_STATUS: Record<string, string> = { PENDING: "En attente", APPROVED: "Approuvé", REJECTED: "Refusé", CANCELLED: "Annulé" }
const BONUS_STATUS: Record<string, string> = { DRAFT: "À valider", VALIDATED: "Validée", PAID: "Payée", SETTLED: "Réglée", CANCELLED: "Annulée" }
const PAY_STATUS: Record<string, string> = { DRAFT: "Brouillon", VALIDATED: "Validé", PAID: "Payé" }
const CONTRACT: Record<string, string> = Object.fromEntries(CONTRACT_TYPES.map((item) => [item.value, item.label]))
const PEOPLE_FILTERS = [
  { id: "tous", label: "Tous" },
  { id: "salaries", label: "Salariés" },
  { id: "extras", label: "Extras" },
  { id: "gerants", label: "Gérants" },
] as const

const TABS = [
  { id: "effectif", label: "Équipe" },
  { id: "conges", label: "Congés" },
  { id: "primes", label: "Primes" },
  { id: "paie", label: "Paie" },
  { id: "departs", label: "Départs" },
] as const

function day(date: Date) {
  return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" })
}

type Teams = Array<{ id: string; name: string }>
type EmployeeRow = {
  name: string
  poste: string
  contract: string
  baseMillimes: number
  familyShares: number
  leaveBalanceDays: number
  email: string | null
  phone: string | null
  cin: string | null
  cnssNumber: string | null
  rib: string | null
  hireDate: Date | null
  contractEnd: Date | null
  extraKind: string | null
  missionLabel: string | null
  replacesEmployeeId: string | null
  dailyMillimes: number
  teamId: string | null
  active: boolean
  note: string | null
}

function EmployeeFields({ teams, row, employees }: { teams: Teams; row?: EmployeeRow; employees: Array<{ id: string; name: string }> }) {
  return (
    <>
      <FieldGrid>
        <Field label="Nom complet">
          <input name="name" required defaultValue={row?.name} className={fieldClass} />
        </Field>
        <Field label="Poste">
          <input name="poste" required defaultValue={row?.poste} className={fieldClass} placeholder="Vendeur ambulant" />
        </Field>
        <Field label="Équipe">
          <select name="teamId" defaultValue={row?.teamId || ""} className={fieldClass}>
            <option value="">Sans équipe</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </Field>
      </FieldGrid>
      <ContractFields row={row} employees={employees} />
      <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Coordonnées et paie</p>
      <FieldGrid>
        <Field label="Téléphone">
          <input name="phone" inputMode="tel" defaultValue={row?.phone || ""} className={fieldClass} />
        </Field>
        <Field label="E-mail">
          <input name="email" type="email" defaultValue={row?.email || ""} className={fieldClass} />
        </Field>
        <Field label="CIN">
          <input name="cin" defaultValue={row?.cin || ""} className={fieldClass} />
        </Field>
        <Field label="N° CNSS">
          <input name="cnssNumber" defaultValue={row?.cnssNumber || ""} className={fieldClass} />
        </Field>
        <Field label="RIB">
          <input name="rib" defaultValue={row?.rib || ""} className={fieldClass} />
        </Field>
        {row ? (
          <Field label="Actif">
            <select name="active" defaultValue={row.active ? "1" : "0"} className={fieldClass}>
              <option value="1">Oui</option>
              <option value="0">Non</option>
            </select>
          </Field>
        ) : (
          <Field label="Compte de l’app (id)" hint="Pour lier le salarié à son compte vendeur">
            <input name="userId" className={fieldClass} />
          </Field>
        )}
      </FieldGrid>
      <Field label="Note RH">
        <input name="note" defaultValue={row?.note || ""} className={fieldClass} />
      </Field>
    </>
  )
}

export default async function HrPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await guardPage("/rh")
  const ctx = await getOpsContext()
  if (!ctx.canHr && !ctx.canValidateBonus) {
    return <p className="text-sm text-slate-600">Réservé aux RH et à la validation des primes.</p>
  }
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  const sp = await searchParams
  const tab = (TABS.find((t) => t.id === sp.tab)?.id || "effectif") as (typeof TABS)[number]["id"]
  const month = tnMonthKey()

  try {
    const hr = await loadHr()
    const active = hr.employees.filter((e) => e.active && !e.leftAt)
    const pendingLeaves = hr.leaves.filter((l) => l.status === "PENDING")
    const openExits = hr.settlements.filter((s) => s.status === "DRAFT")
    const salaried = active.filter((e) => e.contract !== "EXTRA" && e.contract !== "GERANT")
    const payroll = salaried.reduce((sum, e) => sum + e.baseMillimes, 0)
    const extras = active.filter((e) => e.contract === "EXTRA")
    const now = new Date()
    const people = sp.qui === "extras" ? "extras" : sp.qui === "gerants" ? "gerants" : sp.qui === "salaries" ? "salaries" : "tous"
    const shown = hr.employees.filter((e) =>
      people === "extras" ? e.contract === "EXTRA" : people === "gerants" ? e.contract === "GERANT" : people === "salaries" ? e.contract !== "EXTRA" && e.contract !== "GERANT" : true,
    )
    const nameOf = (id: string | null) => hr.employees.find((e) => e.id === id)?.name
    const employeeOptions = active.map((e) => ({ id: e.id, name: e.name }))

    const action =
      tab === "effectif" && ctx.canHr ? (
        <OpsDrawer label="Nouvelle personne" wide title="Nouvelle personne" description="Salarié, gérant sans contrat ou extra (mission ciblée, remplacement).">
          <OpsForm action={employeeAction} submit="Enregistrer">
            <EmployeeFields teams={hr.teams} employees={employeeOptions} />
          </OpsForm>
        </OpsDrawer>
      ) : tab === "conges" && ctx.canHr ? (
        <OpsDrawer label="Demande de congé" title="Nouvelle demande de congé">
          <OpsForm action={leaveRequestAction} submit="Enregistrer la demande">
            <Field label="Salarié">
              <SearchSelect name="employeeId" options={active.map((employee) => ({ value: employee.id, label: `${employee.name} · solde ${employee.leaveBalanceDays} j` }))} required />
            </Field>
            <FieldGrid>
              <Field label="Type">
                <select name="kind" className={fieldClass}>
                  {Object.entries(LEAVE_KIND).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Nombre de jours">
                <input name="days" type="number" min={1} defaultValue={1} className={fieldClass} />
              </Field>
              <Field label="Du">
                <input name="startDate" type="date" required className={fieldClass} />
              </Field>
              <Field label="Au">
                <input name="endDate" type="date" required className={fieldClass} />
              </Field>
            </FieldGrid>
            <Field label="Motif">
              <input name="reason" className={fieldClass} />
            </Field>
          </OpsForm>
        </OpsDrawer>
      ) : tab === "primes" && (ctx.canValidateBonus || ctx.canHr) ? (
        <OpsDrawer label="Calculer les primes" icon="none" title="Calculer les primes du mois" description="Calcul à partir des objectifs et des ventes du mois en cours.">
          <OpsForm action={bonusMonthAction} submit="Lancer le calcul">
            <input type="hidden" name="month" value={month} />
          </OpsForm>
        </OpsDrawer>
      ) : tab === "paie" && ctx.canHr ? (
        <OpsDrawer label="Préparer un bulletin" title="Préparer un bulletin de paie" description="CNSS, IRPP et charges patronales calculées selon le barème.">
          <OpsForm action={payslipAction} submit="Calculer le bulletin">
            <FieldGrid>
              <Field label="Salarié">
                <SearchSelect name="employeeId" options={salaried.map((employee) => ({ value: employee.id, label: `${employee.name}` }))} required />
              </Field>
              <Field label="Mois">
                <input name="month" type="month" defaultValue={month} className={fieldClass} />
              </Field>
            </FieldGrid>
          </OpsForm>
        </OpsDrawer>
      ) : tab === "departs" && ctx.canHr ? (
        <OpsDrawer label="Enregistrer un départ" variant="danger" icon="none" title="Enregistrer un départ" description="Le salarié devient inactif et une clôture de ses soldes est ouverte.">
          <OpsForm action={resignEmployeeAction} submit="Enregistrer le départ" tone="danger">
            <Field label="Salarié">
              <SearchSelect name="employeeId" options={active.map((employee) => ({ value: employee.id, label: `${employee.name}` }))} required />
            </Field>
            <FieldGrid>
              <Field label="Motif">
                <select name="reason" className={fieldClass}>
                  <option value="DEMISSION">Démission</option>
                  <option value="FIN_CDD">Fin de CDD</option>
                  <option value="LICENCIEMENT">Licenciement</option>
                  <option value="FIN_ESSAI">Fin de période d’essai</option>
                  <option value="AUTRE">Autre</option>
                </select>
              </Field>
              <Field label="Date de sortie">
                <input name="exitedAt" type="date" className={fieldClass} />
              </Field>
            </FieldGrid>
            <Field label="Note">
              <input name="note" className={fieldClass} />
            </Field>
          </OpsForm>
        </OpsDrawer>
      ) : null

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="users"
          eyebrow="Organisation"
          title="Équipe & paie"
          description="Salariés, congés, primes, bulletins de paie et départs."
          actions={action}
        />

        <OpsStatStrip
          items={[
            {
              label: "Équipe active",
              value: String(active.length),
              hint: `${salaried.length} salarié(s) · ${extras.length} extra(s) · base ${formatTnd(payroll)}`,
              icon: "users",
              tone: "violet",
            },
            { label: "Congés à valider", value: String(pendingLeaves.length), icon: "calendar", tone: pendingLeaves.length ? "amber" : "emerald", href: `${href("/rh")}?tab=conges` },
            { label: "Primes à valider", value: String(hr.bonuses.filter((b) => b.status === "DRAFT").length), icon: "sparkles", tone: "sky", href: `${href("/rh")}?tab=primes` },
            { label: "Départs à clôturer", value: String(openExits.length), icon: "alert", tone: openExits.length ? "rose" : "slate", href: `${href("/rh")}?tab=departs` },
          ]}
        />

        <OpsTabs
          tabs={TABS.map((item) => ({
            href: `${href("/rh")}?tab=${item.id}`,
            label: item.label,
            active: tab === item.id,
            count:
              item.id === "effectif"
                ? active.length
                : item.id === "conges"
                  ? pendingLeaves.length || undefined
                  : item.id === "departs"
                    ? openExits.length || undefined
                    : undefined,
          }))}
        />

        {tab === "effectif" ? (
          <OpsTabs
            tabs={PEOPLE_FILTERS.map((item) => ({
              href: `${href("/rh")}?tab=effectif${item.id === "tous" ? "" : `&qui=${item.id}`}`,
              label: item.label,
              active: people === item.id,
            }))}
          />
        ) : null}

        {tab === "effectif" ? (
          <OpsDataTable
            title="Équipe"
            empty="Personne dans cette catégorie. Utilisez « Nouvelle personne »."
            rows={shown}
            search={(row) => `${row.name} ${row.poste} ${row.team?.name || ""} ${row.phone || ""} ${row.missionLabel || ""}`}
            columns={[
              {
                key: "name",
                header: "Salarié",
                cell: (row) => (
                  <div className="flex items-center gap-3">
                    <OpsAvatar name={row.name} size="sm" />
                    <div>
                      <p className="font-semibold text-slate-900">{row.name}</p>
                      <p className="text-xs text-slate-500">
                        {row.poste} · {CONTRACT[row.contract] || row.contract}
                        {row.contract === "EXTRA"
                          ? ` · ${row.extraKind === "REMPLACEMENT" ? `remplace ${nameOf(row.replacesEmployeeId) || "un salarié"}` : row.missionLabel || "mission"}`
                          : ""}
                      </p>
                      {row.contractEnd ? (
                        <p className="text-xs text-slate-400">
                          {row.hireDate ? `${day(row.hireDate)} → ` : "Jusqu’au "}
                          {day(row.contractEnd)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ),
              },
              { key: "team", header: "Équipe", cell: (row) => row.team?.name || "—" },
              {
                key: "base",
                header: "Rémunération",
                className: "text-right tabular-nums",
                cell: (row) =>
                  row.contract === "EXTRA"
                    ? `${formatTnd(row.dailyMillimes)} / jour`
                    : row.contract === "GERANT" && row.baseMillimes === 0
                      ? "—"
                      : `${formatTnd(row.baseMillimes)} / mois`,
              },
              {
                key: "leave",
                header: "Congés",
                className: "text-right tabular-nums",
                cell: (row) => (row.contract === "EXTRA" || row.contract === "GERANT" ? "—" : `${row.leaveBalanceDays} j`),
              },
              {
                key: "status",
                header: "Statut",
                cell: (row) =>
                  row.leftAt ? (
                    <OpsBadge tone="danger">Sorti le {day(row.leftAt)}</OpsBadge>
                  ) : row.contractEnd && row.contractEnd < now && row.active ? (
                    <OpsBadge tone="warn">{row.contract === "EXTRA" ? "Mission terminée" : "Contrat échu"}</OpsBadge>
                  ) : (
                    <OpsBadge tone={row.active ? "good" : "neutral"}>{row.active ? "Actif" : "Inactif"}</OpsBadge>
                  ),
              },
              {
                key: "actions",
                header: "",
                className: "text-right",
                cell: (row) =>
                  ctx.canHr && !row.leftAt ? (
                    <div className="flex justify-end gap-1.5">
                      {row.contract === "EXTRA" ? (
                        <OpsDrawer
                          label="Payer"
                          size="sm"
                          icon="none"
                          title={`Payer ${row.name}`}
                          description="Le paiement est enregistré en charge « Extras » du mois et compte dans la marge nette."
                        >
                          <OpsForm action={payExtraAction} submit="Enregistrer le paiement">
                            <input type="hidden" name="employeeId" value={row.id} />
                            <FieldGrid>
                              <Field label="Jours travaillés">
                                <input name="days" type="number" min={1} step="0.5" defaultValue={1} className={fieldClass} />
                              </Field>
                              <Field label="Montant total (TND)" hint={`Vide = jours × ${formatTnd(row.dailyMillimes)}`}>
                                <input name="amount" inputMode="decimal" className={fieldClass} />
                              </Field>
                              <Field label="Mois">
                                <input name="month" type="month" defaultValue={month} className={fieldClass} />
                              </Field>
                            </FieldGrid>
                          </OpsForm>
                        </OpsDrawer>
                      ) : null}
                      <OpsRowActions
                        editTitle={`Fiche de ${row.name}`}
                        editContent={
                          <OpsForm action={updateEmployeeAction} submit="Enregistrer">
                            <input type="hidden" name="id" value={row.id} />
                            <EmployeeFields teams={hr.teams} row={row} employees={employeeOptions.filter((e) => e.id !== row.id)} />
                          </OpsForm>
                        }
                      />
                    </div>
                  ) : null,
              },
            ]}
          />
        ) : null}

        {tab === "conges" ? (
          <OpsDataTable
            title="Demandes de congés"
            empty="Aucune demande de congé."
            rows={hr.leaves}
            search={(row) => `${row.employee.name} ${LEAVE_KIND[row.kind] || ""} ${row.reason || ""}`}
            columns={[
              {
                key: "who",
                header: "Salarié",
                cell: (row) => (
                  <span className="flex items-center gap-2.5">
                    <OpsAvatar name={row.employee.name} size="sm" />
                    <span className="font-semibold text-slate-900">{row.employee.name}</span>
                  </span>
                ),
              },
              { key: "kind", header: "Type", cell: (row) => LEAVE_KIND[row.kind] || row.kind },
              {
                key: "period",
                header: "Période",
                cell: (row) => (
                  <div>
                    <p>
                      {day(row.startDate)} → {day(row.endDate)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {row.days} jour(s){row.reason ? ` · ${row.reason}` : ""}
                    </p>
                  </div>
                ),
              },
              {
                key: "status",
                header: "Statut",
                cell: (row) => (
                  <OpsBadge tone={row.status === "APPROVED" ? "good" : row.status === "REJECTED" ? "danger" : row.status === "PENDING" ? "warn" : "neutral"}>
                    {LEAVE_STATUS[row.status] || row.status}
                  </OpsBadge>
                ),
              },
              {
                key: "actions",
                header: "",
                className: "text-right",
                cell: (row) =>
                  row.status === "PENDING" && ctx.canHr ? (
                    <div className="flex justify-end gap-1.5">
                      <OpsDrawer label="Décider" size="sm" icon="none" title={`Congé de ${row.employee.name}`} description={`${LEAVE_KIND[row.kind] || row.kind} · ${row.days} jour(s) · du ${day(row.startDate)} au ${day(row.endDate)}`}>
                        <div className="space-y-3">
                          <OpsForm action={decideLeaveAction} submit="Approuver le congé">
                            <input type="hidden" name="id" value={row.id} />
                            <input type="hidden" name="decision" value="APPROVED" />
                          </OpsForm>
                          <OpsForm action={decideLeaveAction} submit="Refuser" tone="danger">
                            <input type="hidden" name="id" value={row.id} />
                            <input type="hidden" name="decision" value="REJECTED" />
                          </OpsForm>
                        </div>
                      </OpsDrawer>
                    </div>
                  ) : null,
              },
            ]}
          />
        ) : null}

        {tab === "primes" ? (
          <OpsDataTable
            title="Primes"
            empty="Aucune prime calculée. Utilisez « Calculer les primes »."
            rows={hr.bonuses}
            search={(row) => `${row.employee.name} ${row.month}`}
            columns={[
              {
                key: "employee",
                header: "Salarié",
                cell: (row) => (
                  <span className="flex items-center gap-2.5">
                    <OpsAvatar name={row.employee.name} size="sm" />
                    <span className="font-semibold text-slate-900">{row.employee.name}</span>
                  </span>
                ),
              },
              { key: "month", header: "Mois", cell: (row) => row.month },
              { key: "points", header: "Points", className: "text-right tabular-nums", cell: (row) => (row.pointsX10 / 10).toFixed(1) },
              { key: "amount", header: "Prime", className: "text-right", cell: (row) => <span className="font-semibold tabular-nums">{formatTnd(row.amountMillimes + row.annualComplementMillimes)}</span> },
              {
                key: "status",
                header: "Statut",
                cell: (row) => (
                  <OpsBadge tone={row.status === "VALIDATED" || row.status === "SETTLED" || row.status === "PAID" ? "good" : row.status === "DRAFT" ? "warn" : "neutral"}>
                    {BONUS_STATUS[row.status] || row.status}
                  </OpsBadge>
                ),
              },
              {
                key: "actions",
                header: "",
                className: "text-right",
                cell: (row) =>
                  row.status === "DRAFT" && ctx.canValidateBonus ? (
                    <div className="flex justify-end">
                      <OpsDrawer label="Valider" size="sm" icon="none" title={`Valider la prime de ${row.employee.name}`} description={`${row.month} · ${formatTnd(row.amountMillimes + row.annualComplementMillimes)}`}>
                        <OpsForm action={validateBonusAction} submit="Valider la prime">
                          <input type="hidden" name="id" value={row.id} />
                        </OpsForm>
                      </OpsDrawer>
                    </div>
                  ) : null,
              },
            ]}
          />
        ) : null}

        {tab === "paie" ? (
          <OpsDataTable
            title="Bulletins de paie"
            empty="Aucun bulletin. Utilisez « Préparer un bulletin »."
            rows={hr.payslips}
            search={(row) => `${row.employee.name} ${row.month}`}
            columns={[
              {
                key: "who",
                header: "Bulletin",
                cell: (row) => (
                  <span className="flex items-center gap-2.5">
                    <OpsAvatar name={row.employee.name} size="sm" />
                    <span>
                      <span className="block font-semibold text-slate-900">{row.employee.name}</span>
                      <span className="block text-xs text-slate-500">{row.month}</span>
                    </span>
                  </span>
                ),
              },
              { key: "gross", header: "Brut", className: "text-right tabular-nums", cell: (row) => formatTnd(row.grossMillimes) },
              { key: "cnss", header: "CNSS", className: "text-right tabular-nums", cell: (row) => formatTnd(row.cnssEmployeeMillimes) },
              { key: "irpp", header: "IRPP", className: "text-right tabular-nums", cell: (row) => formatTnd(row.irppMillimes) },
              { key: "net", header: "Net à payer", className: "text-right", cell: (row) => <span className="font-semibold tabular-nums">{formatTnd(row.netMillimes)}</span> },
              {
                key: "actions",
                header: "",
                className: "text-right",
                cell: (row) =>
                  row.status === "DRAFT" && ctx.canHr ? (
                    <div className="flex justify-end">
                      <OpsDrawer label="Valider" size="sm" icon="none" title={`Valider le bulletin de ${row.employee.name}`} description="Le bulletin est comptabilisé à la validation.">
                        <OpsForm action={validatePayslipAction} submit="Valider et comptabiliser">
                          <input type="hidden" name="id" value={row.id} />
                        </OpsForm>
                      </OpsDrawer>
                    </div>
                  ) : (
                    <div className="flex justify-end">
                      <OpsBadge tone={row.status === "DRAFT" ? "warn" : "good"}>{PAY_STATUS[row.status] || row.status}</OpsBadge>
                    </div>
                  ),
              },
            ]}
          />
        ) : null}

        {tab === "departs" ? (
          <OpsDataTable
            title="Clôtures de départ"
            description="Démission ou fin de contrat : congés restants et primes à régler."
            empty="Aucun départ."
            rows={hr.settlements}
            columns={[
              {
                key: "who",
                header: "Salarié",
                cell: (row) => (
                  <span className="flex items-center gap-2.5">
                    <OpsAvatar name={row.employee.name} size="sm" />
                    <span>
                      <span className="block font-semibold text-slate-900">{row.employee.name}</span>
                      <span className="block text-xs text-slate-500">
                        {row.reason} · {day(row.exitedAt)}
                      </span>
                    </span>
                  </span>
                ),
              },
              { key: "leave", header: "Congés dus", cell: (row) => `${row.leaveDaysDue} j · ${formatTnd(row.leavePayMillimes)}` },
              { key: "bonus", header: "Primes dues", className: "text-right tabular-nums", cell: (row) => formatTnd(row.bonusDueMillimes) },
              { key: "status", header: "Statut", cell: (row) => <OpsBadge tone={row.status === "CLOSED" ? "good" : "warn"}>{row.status === "CLOSED" ? "Clôturé" : "À clôturer"}</OpsBadge> },
              {
                key: "actions",
                header: "",
                className: "text-right",
                cell: (row) =>
                  row.status === "DRAFT" && (ctx.canHr || ctx.canFinance) ? (
                    <div className="flex justify-end">
                      <OpsDrawer label="Clôturer" size="sm" icon="none" title={`Clôturer le départ de ${row.employee.name}`} description="Montants définitifs à régler au salarié.">
                        <OpsForm action={closeExitSettlementAction} submit="Clôturer définitivement">
                          <input type="hidden" name="id" value={row.id} />
                          <FieldGrid>
                            <Field label="Indemnité de congés (TND)">
                              <input name="leavePay" inputMode="decimal" defaultValue={(row.leavePayMillimes / 1000).toFixed(3)} className={fieldClass} />
                            </Field>
                            <Field label="Primes à régler (TND)">
                              <input name="bonusDue" inputMode="decimal" defaultValue={(row.bonusDueMillimes / 1000).toFixed(3)} className={fieldClass} />
                            </Field>
                          </FieldGrid>
                          <Field label="Note">
                            <input name="note" defaultValue={row.note || ""} className={fieldClass} />
                          </Field>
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
