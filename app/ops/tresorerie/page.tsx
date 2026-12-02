import { guardPage } from "@/lib/ops/guard"
import { SearchSelect } from "@/app/ops/_components/search-select"
import { headers } from "next/headers"
import { getOpsContext } from "@/lib/ops/context"
import { isOpsPublicHost, opsHref } from "@/lib/ops/host"
import { isOpsSchemaMissing } from "@/lib/ops/queries"
import { formatTnd } from "@/lib/ops/money"
import { isCopiedPayment, tnDayRange, tnTimeLabel } from "@/lib/ops/live"
import { isPeriodKey, periodLabel, periodTabs, periodWhere, type PeriodKey } from "@/lib/ops/periods"
import { prisma } from "@/lib/prisma"
import { OpsMissing } from "../_components/shell"
import { Field, FieldGrid, OpsForm, fieldClass } from "../_components/form"
import { OpsDrawer } from "../_components/drawer"
import { OpsDataTable } from "../_components/data-table"
import { OpsAvatar, OpsBadge, OpsPageHeader, OpsStatStrip, OpsTabs } from "../_components/ui"
import { cancelCashMoveAction, cashCountAction, cashGapDecisionAction, cashMoveAction } from "@/app/actions/ops-field"
import { GAP_DECISIONS } from "@/lib/ops/cash-count"

const KIND: Record<string, { label: string; tone: "good" | "warn" | "info" | "neutral" }> = {
  FLOAT: { label: "Fond de caisse donné", tone: "info" },
  REMITTANCE: { label: "Versement vendeur", tone: "good" },
  BANK_DEPOSIT: { label: "Dépôt en banque", tone: "neutral" },
  PETTY: { label: "Petite dépense", tone: "warn" },
  SHORTAGE: { label: "Manque à l’arrêté", tone: "warn" },
  SURPLUS: { label: "Excès à l’arrêté", tone: "info" },
}

const GAP_STATUS: Record<string, { label: string; tone: "good" | "warn" | "danger" | "neutral" | "info" }> = {
  PENDING: { label: "À décider", tone: "danger" },
  SELLER: { label: "À la charge du vendeur", tone: "warn" },
  COMPANY: { label: "Perte société", tone: "neutral" },
  INCOME: { label: "Gardé (produit)", tone: "info" },
  RETURNED: { label: "Rendu au vendeur", tone: "neutral" },
}

function dinars(millimes: number) {
  const sign = millimes < 0 ? "-" : ""
  return `${sign}${Math.round(Math.abs(millimes) / 1000).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TND`
}

export default async function TreasuryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await guardPage("/tresorerie")
  const ctx = await getOpsContext()
  const sp = await searchParams
  const period: PeriodKey = isPeriodKey(sp.periode) ? sp.periode : "7j"
  const host = (await headers()).get("host")
  const href = (path: string) => opsHref(path, isOpsPublicHost(host))
  if (!ctx.canSell && !ctx.canCash) return <p className="text-sm text-slate-600">Réservé à la caisse et aux vendeurs.</p>
  try {
    const today = tnDayRange()
    const mine = !ctx.canCash
    const [moves, totals, todayMoves, todayPayments, users] = await Promise.all([
      prisma.opsCashMove.findMany({
        where: { createdAt: periodWhere(period), ...(mine ? { OR: [{ sellerUserId: ctx.userId }, { createdBy: ctx.userId }] } : {}) },
        orderBy: { createdAt: "desc" },
        take: 500,
      }),
      prisma.opsCashMove.groupBy({ by: ["kind", "gapStatus"], where: { cancelledAt: null }, _sum: { amountMillimes: true } }),
      prisma.opsCashMove.findMany({
        where: { createdAt: { gte: today.from, lt: today.to }, cancelledAt: null, ...(mine ? { sellerUserId: ctx.userId } : {}) },
        select: { kind: true, amountMillimes: true, sellerUserId: true },
      }),
      prisma.opsPayment.findMany({
        where: {
          paidAt: { gte: today.from, lt: today.to },
          method: "CASH",
          document: { status: { not: "CANCELLED" }, kind: { not: "AVOIR" }, ...(mine ? { sellerUserId: ctx.userId } : {}) },
        },
        select: { amountMillimes: true, paidAt: true, document: { select: { sellerUserId: true, sourceDocumentId: true, createdAt: true } } },
      }),
      prisma.user.findMany({ where: { role: { in: ["ADMIN", "AGENT"] } }, select: { id: true, name: true, email: true }, take: 200 }),
    ])

    const total = (kind: string, status?: string) =>
      totals.filter((row) => row.kind === kind && (!status || row.gapStatus === status)).reduce((sum, row) => sum + (row._sum.amountMillimes ?? 0), 0)
    // Un excès rendu au vendeur sort de la caisse société.
    const companyCash = total("REMITTANCE") - total("FLOAT") - total("BANK_DEPOSIT") - total("SURPLUS", "RETURNED")
    // Écarts d'arrêté de caisse (manques et excès), visibles par la caisse et la direction.
    const director = ctx.canFinance || ctx.role === "ADMIN"
    const gaps = ctx.canCash || director
      ? await prisma.opsCashMove.findMany({
          where: { kind: { in: ["SHORTAGE", "SURPLUS"] }, cancelledAt: null, OR: [{ gapStatus: "PENDING" }, { createdAt: { gte: new Date(Date.now() - 90 * 86_400_000) } }] },
          orderBy: [{ createdAt: "desc" }],
          take: 200,
        })
      : []
    const pendingGaps = gaps.filter((gap) => gap.gapStatus === "PENDING")
    const monthStart = new Date(Date.now() - 30 * 86_400_000)
    const gapBySeller = new Map<string, { shortage: number; surplus: number; count: number }>()
    for (const gap of gaps.filter((row) => row.createdAt >= monthStart && row.sellerUserId)) {
      const entry = gapBySeller.get(gap.sellerUserId!) ?? { shortage: 0, surplus: 0, count: 0 }
      if (gap.kind === "SHORTAGE") entry.shortage += gap.amountMillimes
      else entry.surplus += gap.amountMillimes
      entry.count += 1
      gapBySeller.set(gap.sellerUserId!, entry)
    }
    const lastDeposit = await prisma.opsCashMove.findFirst({ where: { kind: "BANK_DEPOSIT" }, orderBy: { createdAt: "desc" } })
    const days = lastDeposit ? Math.floor((Date.now() - lastDeposit.createdAt.getTime()) / 86_400_000) : null
    const userName = new Map(users.map((user) => [user.id, user.name || user.email || "Vendeur"]))

    // Clôture du jour par vendeur : fond + ventes espèces − versements − petites dépenses.
    const ledger = new Map<string, { float: number; cash: number; remitted: number; petty: number; shortage: number; surplus: number }>()
    const row = (id: string) => {
      const current = ledger.get(id) ?? { float: 0, cash: 0, remitted: 0, petty: 0, shortage: 0, surplus: 0 }
      ledger.set(id, current)
      return current
    }
    for (const payment of todayPayments) {
      if (isCopiedPayment(payment, payment.document)) continue
      row(payment.document.sellerUserId).cash += payment.amountMillimes
    }
    for (const move of todayMoves) {
      if (!move.sellerUserId) continue
      if (move.kind === "FLOAT") row(move.sellerUserId).float += move.amountMillimes
      if (move.kind === "REMITTANCE") row(move.sellerUserId).remitted += move.amountMillimes
      if (move.kind === "PETTY") row(move.sellerUserId).petty += move.amountMillimes
      if (move.kind === "SHORTAGE") row(move.sellerUserId).shortage += move.amountMillimes
      if (move.kind === "SURPLUS") row(move.sellerUserId).surplus += move.amountMillimes
    }
    const closing = [...ledger.entries()]
      .map(([id, value]) => ({ id, name: userName.get(id) || "Vendeur", ...value, left: value.float + value.cash - value.remitted - value.petty - value.shortage + value.surplus }))
      .sort((a, b) => b.left - a.left)
    const withSellers = closing.reduce((sum, item) => sum + Math.max(0, item.left), 0)
    const myLeft = closing.find((item) => item.id === ctx.userId)?.left ?? 0

    const sellerSelect = (defaultValue: string) =>
      ctx.canCash ? (
        <Field label="Vendeur">
          <SearchSelect name="sellerUserId" options={users.map((user) => ({ value: user.id, label: `${user.name || user.email}` }))} defaultValue={defaultValue} required />
        </Field>
      ) : (
        <input type="hidden" name="sellerUserId" value={ctx.userId} />
      )

    return (
      <div className="space-y-6">
        <OpsPageHeader
          icon="bank"
          eyebrow="Argent"
          title="Caisse & banque"
          description="Le vendeur part avec un fond de caisse, verse ses espèces le soir, et la caisse dépose en banque."
          actions={
            <>
              <OpsDrawer label="Petite dépense" variant="secondary" icon="none" title="Petite dépense" description="Carburant, péage, téléphone… payée avec l’argent de la tournée.">
                <OpsForm action={cashMoveAction} submit="Enregistrer la dépense">
                  <input type="hidden" name="kind" value="PETTY" />
                  {sellerSelect(ctx.userId)}
                  <FieldGrid>
                    <Field label="Montant (TND)">
                      <input name="amount" required inputMode="decimal" className={fieldClass} />
                    </Field>
                    <Field label="Motif">
                      <input name="note" required className={fieldClass} placeholder="Gasoil, péage…" />
                    </Field>
                  </FieldGrid>
                </OpsForm>
              </OpsDrawer>
              {ctx.canCash ? (
                <>
                  <OpsDrawer label="Fond de caisse" variant="secondary" icon="none" title="Fond de caisse du matin" description="Monnaie remise au vendeur avant la tournée.">
                    <OpsForm action={cashMoveAction} submit="Donner le fond">
                      <input type="hidden" name="kind" value="FLOAT" />
                      {sellerSelect("")}
                      <Field label="Montant (TND)">
                        <input name="amount" required inputMode="decimal" className={fieldClass} />
                      </Field>
                    </OpsForm>
                  </OpsDrawer>
                  <OpsDrawer label="Dépôt banque" variant="secondary" icon="none" title="Dépôt en banque" description="Transfert de la caisse société vers la banque.">
                    <OpsForm action={cashMoveAction} submit="Enregistrer le dépôt">
                      <input type="hidden" name="kind" value="BANK_DEPOSIT" />
                      <FieldGrid>
                        <Field label="Montant (TND)">
                          <input name="amount" required inputMode="decimal" defaultValue={companyCash > 0 ? (companyCash / 1000).toFixed(3) : ""} className={fieldClass} />
                        </Field>
                        <Field label="N° bordereau">
                          <input name="reference" className={fieldClass} />
                        </Field>
                      </FieldGrid>
                    </OpsForm>
                  </OpsDrawer>
                </>
              ) : null}
              {ctx.canCash ? (
                <OpsDrawer label="Arrêté de caisse" title="Arrêté de caisse d’un vendeur" description="Comptez l’argent rendu. S’il y a un écart avec ce qui est attendu, le motif est obligatoire et la direction décide.">
                  <OpsForm action={cashCountAction} submit="Enregistrer l’arrêté">
                    {sellerSelect("")}
                    <Field label="Espèces comptées (TND)">
                      <input name="counted" required inputMode="decimal" className={fieldClass} />
                    </Field>
                    <Field label="Motif de l’écart (si écart)">
                      <input name="reason" className={fieldClass} placeholder="Erreur de monnaie, vente oubliée…" />
                    </Field>
                  </OpsForm>
                </OpsDrawer>
              ) : null}
            </>
          }
        />

        <OpsStatStrip
          items={
            ctx.canCash
              ? [
                  { label: "Chez les vendeurs", value: dinars(withSellers), hint: "Espèces à verser aujourd’hui", icon: "wallet", tone: withSellers > 0 ? "amber" : "slate" },
                  { label: "Caisse société", value: dinars(companyCash), hint: "Versements − fonds − dépôts", icon: "coins", tone: "violet" },
                  { label: "Déposé en banque", value: dinars(total("BANK_DEPOSIT")), hint: "Total cumulé", icon: "bank", tone: "sky" },
                  {
                    label: "Dernier dépôt",
                    value: days == null ? "Jamais" : days === 0 ? "Aujourd’hui" : `Il y a ${days} j`,
                    hint: days != null && days >= 2 ? "À faire aujourd’hui" : "À jour",
                    icon: "calendar",
                    tone: days != null && days >= 2 ? "rose" : "emerald",
                  },
                ]
              : [
                  { label: "Dans ma poche", value: dinars(myLeft), hint: "À verser ce soir", icon: "wallet", tone: myLeft > 0 ? "amber" : "emerald" },
                  { label: "Ventes en espèces", value: dinars(closing.find((item) => item.id === ctx.userId)?.cash ?? 0), hint: "Aujourd’hui", icon: "coins", tone: "violet" },
                  { label: "Déjà versé", value: dinars(closing.find((item) => item.id === ctx.userId)?.remitted ?? 0), hint: "Aujourd’hui", icon: "check", tone: "emerald" },
                ]
          }
        />

        <OpsDataTable
          title="Clôture du jour par vendeur"
          description="Fond de caisse + ventes en espèces − versements − petites dépenses ± écarts = reste à verser. « Compter » fait l’arrêté : ce qui est compté est versé, l’écart est noté avec son motif."
          empty="Aucun mouvement d’argent aujourd’hui."
          searchable={false}
          rows={closing}
          columns={[
            {
              key: "name",
              header: "Vendeur",
              cell: (item) => (
                <span className="flex items-center gap-2.5">
                  <OpsAvatar name={item.name} size="sm" />
                  <span className="font-semibold text-slate-900">{item.name}</span>
                </span>
              ),
            },
            { key: "float", header: "Fond", className: "text-right tabular-nums", cell: (item) => formatTnd(item.float) },
            { key: "cash", header: "Ventes espèces", className: "text-right tabular-nums", cell: (item) => formatTnd(item.cash) },
            { key: "remitted", header: "Versé", className: "text-right tabular-nums", cell: (item) => formatTnd(item.remitted) },
            { key: "petty", header: "Dépenses", className: "text-right tabular-nums", cell: (item) => formatTnd(item.petty) },
            {
              key: "left",
              header: "Reste à verser",
              className: "text-right",
              cell: (item) =>
                item.left > 0 ? <OpsBadge tone="warn">{formatTnd(item.left)}</OpsBadge> : <OpsBadge tone="good">Soldé</OpsBadge>,
            },
            {
              key: "actions",
              header: "",
              className: "text-right",
              cell: (item) =>
                ctx.canCash && item.left !== 0 ? (
                  <div className="flex justify-end">
                    <OpsDrawer
                      label="Compter"
                      size="sm"
                      icon="none"
                      title={`Arrêté de caisse · ${item.name}`}
                      description={`Attendu : ${formatTnd(item.left)}. Comptez les espèces rendues ; s’il manque ou s’il y a trop, écrivez le motif.`}
                    >
                      <OpsForm action={cashCountAction} submit="Enregistrer l’arrêté">
                        <input type="hidden" name="sellerUserId" value={item.id} />
                        <Field label="Espèces comptées (TND)" hint={`Attendu ${(Math.max(0, item.left) / 1000).toFixed(3)} TND`}>
                          <input name="counted" required inputMode="decimal" defaultValue={(Math.max(0, item.left) / 1000).toFixed(3)} className={fieldClass} />
                        </Field>
                        <Field label="Motif de l’écart (obligatoire s’il y a un écart)">
                          <input name="reason" className={fieldClass} placeholder="Erreur de monnaie, vente oubliée, billet faux…" />
                        </Field>
                      </OpsForm>
                    </OpsDrawer>
                  </div>
                ) : null,
            },
          ]}
        />

        {gaps.length ? (
          <OpsDataTable
            title="Écarts de caisse (manques et excès)"
            description={`${pendingGaps.length} à décider · ${dinars(pendingGaps.filter((gap) => gap.kind === "SHORTAGE").reduce((sum, gap) => sum + gap.amountMillimes, 0))} de manques en attente. Sur 30 jours : ${[...gapBySeller.entries()]
              .map(([id, entry]) => `${userName.get(id) || "Vendeur"} ${entry.shortage ? `−${dinars(entry.shortage)}` : ""}${entry.surplus ? ` +${dinars(entry.surplus)}` : ""}`)
              .join(" · ") || "aucun"}.`}
            empty="Aucun écart."
            searchable={false}
            rows={gaps}
            columns={[
              {
                key: "what",
                header: "Écart",
                cell: (gap) => (
                  <div>
                    <OpsBadge tone={gap.kind === "SHORTAGE" ? "danger" : "info"}>{gap.kind === "SHORTAGE" ? "Manque" : "Excès"}</OpsBadge>
                    <p className="mt-1 text-xs text-slate-600">{gap.note}</p>
                  </div>
                ),
              },
              { key: "who", header: "Vendeur", cell: (gap) => (gap.sellerUserId ? userName.get(gap.sellerUserId) || "—" : "—") },
              {
                key: "when",
                header: "Date",
                cell: (gap) => (
                  <span className="tabular-nums text-slate-600">
                    {gap.createdAt.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" })} · {tnTimeLabel(gap.createdAt)}
                    <span className="block text-xs text-slate-400">compté par {userName.get(gap.createdBy) || "—"}</span>
                  </span>
                ),
              },
              {
                key: "amount",
                header: "Montant",
                className: "text-right",
                cell: (gap) => (
                  <span className={`font-semibold tabular-nums ${gap.kind === "SHORTAGE" ? "text-rose-700" : "text-sky-700"}`}>
                    {gap.kind === "SHORTAGE" ? "−" : "+"}
                    {formatTnd(gap.amountMillimes)}
                    {gap.expectedMillimes != null ? <span className="block text-xs font-normal text-slate-400">attendu {formatTnd(gap.expectedMillimes)}</span> : null}
                  </span>
                ),
              },
              {
                key: "status",
                header: "Décision",
                cell: (gap) => (
                  <div>
                    <OpsBadge tone={GAP_STATUS[gap.gapStatus || "PENDING"]?.tone || "neutral"}>{GAP_STATUS[gap.gapStatus || "PENDING"]?.label}</OpsBadge>
                    {gap.decidedByUserId ? (
                      <p className="mt-1 text-xs text-slate-500">
                        par {userName.get(gap.decidedByUserId) || "—"}
                        {gap.decisionNote ? ` · ${gap.decisionNote}` : ""}
                      </p>
                    ) : null}
                  </div>
                ),
              },
              {
                key: "act",
                header: "",
                className: "text-right",
                cell: (gap) =>
                  director && gap.gapStatus === "PENDING" ? (
                    <div className="flex justify-end">
                      <OpsDrawer label="Décider" size="sm" icon="none" title={`${gap.kind === "SHORTAGE" ? "Manque" : "Excès"} de ${formatTnd(gap.amountMillimes)}`} description={`${gap.sellerUserId ? userName.get(gap.sellerUserId) : ""} · motif : ${gap.note || "—"}`}>
                        <OpsForm action={cashGapDecisionAction} submit="Enregistrer la décision">
                          <input type="hidden" name="id" value={gap.id} />
                          <div className="space-y-2">
                            {GAP_DECISIONS[gap.kind as "SHORTAGE" | "SURPLUS"].map((choice) => (
                              <label key={choice.value} className="flex cursor-pointer items-start gap-3 rounded-xl p-3 text-sm ring-1 ring-inset ring-slate-200 has-[:checked]:bg-violet-50 has-[:checked]:ring-violet-400">
                                <input type="radio" name="decision" value={choice.value} required className="mt-0.5 h-4 w-4 accent-violet-600" />
                                <span>
                                  <span className="block font-semibold text-slate-900">{choice.label}</span>
                                  <span className="block text-xs text-slate-500">{choice.hint}</span>
                                </span>
                              </label>
                            ))}
                          </div>
                          <Field label="Note (facultative)">
                            <input name="note" className={fieldClass} />
                          </Field>
                        </OpsForm>
                      </OpsDrawer>
                    </div>
                  ) : null,
              },
            ]}
          />
        ) : null}

        <OpsTabs tabs={periodTabs(href("/tresorerie"), period, {}, "periode", "7j")} />

        <OpsDataTable
          title={`Mouvements · ${periodLabel(period)}`}
          empty="Aucun mouvement."
          rows={moves}
          search={(move) => `${KIND[move.kind]?.label || move.kind} ${move.note || ""} ${move.reference || ""} ${move.sellerUserId ? userName.get(move.sellerUserId) || "" : ""}`}
          columns={[
            {
              key: "kind",
              header: "Mouvement",
              cell: (move) => (
                <div className={move.cancelledAt ? "opacity-60" : ""}>
                  <OpsBadge tone={KIND[move.kind]?.tone || "neutral"}>{KIND[move.kind]?.label || move.kind}</OpsBadge>
                  {move.cancelledAt ? (
                    <span className="ml-1.5">
                      <OpsBadge tone="danger">Annulé</OpsBadge>
                    </span>
                  ) : null}
                  {move.note || move.reference ? <p className="mt-1 text-xs text-slate-500">{[move.note, move.reference].filter(Boolean).join(" · ")}</p> : null}
                  {move.cancelledAt ? (
                    <p className="mt-1 text-xs text-rose-700">
                      Annulé par {userName.get(move.cancelledByUserId || "") || "—"} : {move.cancelReason}
                    </p>
                  ) : null}
                </div>
              ),
            },
            { key: "who", header: "Vendeur", cell: (move) => (move.sellerUserId ? userName.get(move.sellerUserId) || "—" : "Caisse") },
            {
              key: "when",
              header: "Date",
              cell: (move) => (
                <span className="tabular-nums text-slate-600">
                  {move.createdAt.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" })} · {tnTimeLabel(move.createdAt)}
                </span>
              ),
            },
            {
              key: "amount",
              header: "Montant",
              className: "text-right",
              cell: (move) => <span className={`font-semibold tabular-nums ${move.cancelledAt ? "text-slate-400 line-through" : ""}`}>{formatTnd(move.amountMillimes)}</span>,
            },
            {
              key: "fix",
              header: "",
              className: "text-right",
              cell: (move) =>
                director && !move.cancelledAt && (!move.gapStatus || move.gapStatus === "PENDING") ? (
                  <div className="flex justify-end">
                    <OpsDrawer label="Annuler" size="sm" icon="none" variant="ghost" title="Annuler ce mouvement ?" description={`${KIND[move.kind]?.label || move.kind} de ${formatTnd(move.amountMillimes)}. Les écritures sont contre-passées ; le mouvement reste visible, barré, avec votre motif. Ressaisissez ensuite le bon montant.`}>
                      <OpsForm action={cancelCashMoveAction} submit="Annuler le mouvement" tone="danger">
                        <input type="hidden" name="id" value={move.id} />
                        <Field label="Motif (obligatoire)">
                          <input name="reason" required className={fieldClass} placeholder="Montant mal saisi : 120 au lieu de 1200" />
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
