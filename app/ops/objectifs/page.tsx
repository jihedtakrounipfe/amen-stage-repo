import { guardPage } from "@/lib/ops/guard"
import { headers } from "next/headers"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing } from "@/lib/ops/queries"
import { tnMonthKey } from "@/lib/ops/live"
import { loadGoalBoard, type GoalRow } from "@/lib/ops/objective-board"
import { prisma } from "@/lib/prisma"
import { OpsMissing } from "../_components/shell"
import { Field, FieldGrid, OpsForm, fieldClass } from "../_components/form"
import { OpsDrawer } from "../_components/drawer"
import { OpsAvatar, OpsCard, OpsEmptyState, OpsPageHeader, OpsStatStrip, OpsTabs } from "../_components/ui"
import { OpsDangerSubmit } from "../_components/row-actions"
import { GoalFormFields } from "../_components/goal-form"
import { GoalLine, goalValue } from "../_components/goal-card"
import { copyObjectivesAction, deleteObjectiveAction, objectiveAction, updateObjectiveAction } from "@/app/actions/ops"

function shiftMonth(month: string, delta: number) {
  const [year, mon] = month.split("-").map(Number)
  const date = new Date(Date.UTC(year, mon - 1 + delta, 1))
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`
}

function periodName(key: string) {
  if (/^\d{4}$/.test(key)) return `Année ${key}`
  const label = new Date(`${key}-15T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

export default async function GoalsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await guardPage("/objectifs")
  const ctx = await getOpsContext()
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  const sp = await searchParams
  const currentMonth = tnMonthKey()
  const currentYear = currentMonth.slice(0, 4)
  const key = /^\d{4}(-\d{2})?$/.test(sp.p || "") ? (sp.p as string) : currentMonth
  const isYear = /^\d{4}$/.test(key)
  const previousKey = isYear ? String(Number(key) - 1) : shiftMonth(key, -1)
  const canEdit = ctx.canObjectives || ctx.role === "ADMIN"
  try {
    const [board, teams, users, products] = await Promise.all([
      loadGoalBoard(ctx, key),
      prisma.opsTeam.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
      prisma.user.findMany({ where: { role: { in: ["ADMIN", "AGENT"] } }, select: { id: true, name: true, email: true }, orderBy: { name: "asc" }, take: 200 }),
      prisma.opsProduct.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    ])
    const sellers = users.map((user) => ({ id: user.id, name: user.name || user.email || "Vendeur" }))
    const rows = board.rows
    const done = rows.filter((row) => row.pace.done).length
    const behind = rows.filter((row) => row.pace.behind).length
    const daysLeft = rows[0]?.pace.daysLeft ?? Math.max(0, board.range.totalDays - board.elapsed + 1)

    // Regroupement : toute l'équipe, puis équipes, puis vendeurs (les plus en retard d'abord).
    const groups = new Map<string, { name: string; kind: GoalRow["ownerKind"]; rows: GoalRow[] }>()
    for (const row of rows) {
      const groupKey = row.ownerKind === "seller" ? `s:${row.sellerUserId}` : row.ownerKind === "team" ? `t:${row.teamId}` : "company"
      const group = groups.get(groupKey) ?? { name: row.ownerName, kind: row.ownerKind, rows: [] }
      group.rows.push(row)
      groups.set(groupKey, group)
    }
    const order = { company: 0, team: 1, seller: 2 }
    const sorted = [...groups.values()].sort(
      (a, b) =>
        order[a.kind] - order[b.kind] ||
        Math.min(...a.rows.map((row) => row.pace.progressBp)) - Math.min(...b.rows.map((row) => row.pace.progressBp)),
    )

    const tabHref = (value: string) => `${href("/objectifs")}${value === currentMonth ? "" : `?p=${value}`}`
    const tabs = [shiftMonth(currentMonth, -1), currentMonth, shiftMonth(currentMonth, 1), currentYear, String(Number(currentYear) - 1)]
    if (!tabs.includes(key)) tabs.unshift(key)

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="target"
          eyebrow="Pilotage"
          title="Objectifs"
          description="Par vendeur, équipe ou toute l’équipe ; au mois ou à l’année ; en argent, en quantité d’un article, en visites ou en clients. Le repère gris sur la barre montre où il faudrait être aujourd’hui."
          actions={
            canEdit ? (
              <>
                <OpsDrawer
                  label="Reprendre la période précédente"
                  variant="secondary"
                  icon="none"
                  title={`Reprendre ${periodName(previousKey)}`}
                  description={`Copie tous les objectifs de ${periodName(previousKey)} vers ${periodName(key)}, avec une hausse si vous voulez.`}
                >
                  <OpsForm action={copyObjectivesAction} submit="Copier les objectifs">
                    <input type="hidden" name="from" value={previousKey} />
                    <input type="hidden" name="to" value={key} />
                    <FieldGrid>
                      <Field label="Hausse des cibles (%)" hint="0 = mêmes cibles, 10 = +10 %">
                        <input name="raisePct" type="number" defaultValue={0} min={-50} max={200} className={fieldClass} />
                      </Field>
                      <Field label="Si la période a déjà des objectifs">
                        <select name="replace" className={fieldClass} defaultValue="0">
                          <option value="0">Ne rien écraser</option>
                          <option value="1">Remplacer</option>
                        </select>
                      </Field>
                    </FieldGrid>
                  </OpsForm>
                </OpsDrawer>
                <OpsDrawer label="Nouvel objectif" wide title="Nouvel objectif" description="Choisissez pour qui, la période, l’indicateur et la cible.">
                  <OpsForm action={objectiveAction} submit="Enregistrer l’objectif" resetOnSuccess>
                    <GoalFormFields
                      sellers={sellers}
                      teams={teams}
                      products={products}
                      defaultMonth={isYear ? currentMonth : key}
                      defaultYear={isYear ? key : currentYear}
                      defaultPeriod={isYear ? "YEAR" : "MONTH"}
                    />
                  </OpsForm>
                </OpsDrawer>
              </>
            ) : null
          }
        />

        <OpsTabs tabs={tabs.map((value) => ({ href: tabHref(value), label: periodName(value), active: value === key }))} />

        <OpsStatStrip
          items={[
            { label: "Objectifs", value: String(rows.length), hint: `${groups.size} vendeur(s) ou équipe(s)`, icon: "target", tone: "violet" },
            { label: "Atteints", value: String(done), hint: rows.length ? `${Math.round((done * 100) / rows.length)} %` : "—", icon: "check", tone: "emerald" },
            { label: "En retard", value: String(behind), hint: "Sous 85 % du rythme", icon: "alert", tone: behind ? "rose" : "slate" },
            { label: "Jours restants", value: String(daysLeft), hint: `sur ${board.range.totalDays}`, icon: "calendar", tone: "sky" },
          ]}
        />

        {rows.length === 0 ? (
          <OpsEmptyState
            icon="target"
            title={`Aucun objectif pour ${periodName(key).toLowerCase()}`}
            text={canEdit ? "Créez-en un avec « Nouvel objectif », ou reprenez ceux de la période précédente en un clic." : "La direction n’a pas encore fixé d’objectif."}
          />
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {sorted.map((group) => (
              <OpsCard key={`${group.kind}-${group.name}`} className="px-5 pt-5">
                <div className="flex items-center gap-3">
                  <OpsAvatar name={group.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">{group.name}</p>
                    <p className="text-xs text-slate-500">
                      {group.rows.length} objectif(s) · {group.rows.filter((row) => row.pace.done).length} atteint(s)
                    </p>
                  </div>
                </div>
                <div className="mt-1 divide-y divide-slate-100">
                  {group.rows.map((row) => (
                    <GoalLine
                      key={row.id}
                      row={row}
                      actions={
                        canEdit ? (
                          <>
                            <OpsDrawer label="Modifier" size="sm" variant="ghost" icon="none" title="Modifier l’objectif" description={`${group.name} · ${row.metricLabel}${row.productName ? ` · ${row.productName}` : ""}`}>
                              <OpsForm action={updateObjectiveAction} submit="Enregistrer">
                                <input type="hidden" name="id" value={row.id} />
                                <FieldGrid>
                                  <Field label={`Cible (${row.money ? "TND" : goalValue(row, 0).split(" ")[1]})`}>
                                    <input name="target" required inputMode="decimal" defaultValue={row.money ? String(row.target / 1000) : String(row.target)} className={fieldClass} />
                                  </Field>
                                  <Field label="Note">
                                    <input name="note" defaultValue={row.note || ""} className={fieldClass} />
                                  </Field>
                                </FieldGrid>
                              </OpsForm>
                            </OpsDrawer>
                            <OpsDangerSubmit action={deleteObjectiveAction} id={row.id} label="Supprimer" confirm="Supprimer cet objectif ?" />
                          </>
                        ) : null
                      }
                    />
                  ))}
                </div>
              </OpsCard>
            ))}
          </div>
        )}
      </div>
    )
  } catch (error) {
    if (isOpsSchemaMissing(error)) return <OpsMissing />
    throw error
  }
}
