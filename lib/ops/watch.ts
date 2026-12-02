import { prisma } from "@/lib/prisma"
import { invoicedDeliveryRows } from "@/lib/ops/invoiced"
import { OPS_ACCOUNTS } from "@/lib/ops/config"
import { purchaseOpen } from "@/lib/ops/ras"

/**
 * Veille de l'activité, calculée par l'application (règles exactes, sans IA) :
 * anomalies (stock, facturation, caisse, prix), échéancier clients / fournisseurs, trésorerie et prévision,
 * indicateurs par vendeur. Gardée chaque nuit (mémoire) pour suivre l'évolution ; l'IA l'explique et la hiérarchise.
 */

const DAY = 86_400_000
const tnd = (millimes: number) => Math.round(millimes) / 1000
const r1 = (value: number) => Math.round(value * 10) / 10
const iso = (date: Date) => date.toLocaleDateString("fr-CA", { timeZone: "Africa/Tunis" })

export type Severity = "haute" | "moyenne" | "basse"
export type Anomaly = {
  code: string
  domaine: "stock" | "facturation" | "caisse" | "prix" | "créances" | "fournisseurs" | "voitures"
  gravite: Severity
  titre: string
  detail: string
  montant?: number
  ref?: string
  vendeur?: string
}

/** Début de la semaine (lundi) d'une date, en clé AAAA-MM-JJ. */
export function weekKey(date: Date) {
  const day = new Date(date)
  const shift = (day.getDay() + 6) % 7
  day.setDate(day.getDate() - shift)
  return iso(day)
}

/** Projection de trésorerie semaine par semaine : solde de départ + entrées − sorties. */
export function projectCash(opening: number, weeks: string[], inflows: Map<string, number>, outflows: Map<string, number>) {
  let balance = opening
  return weeks.map((week) => {
    const entree = inflows.get(week) ?? 0
    const sortie = outflows.get(week) ?? 0
    balance += entree - sortie
    return { semaine: week, entrees: entree, sorties: sortie, solde: balance }
  })
}

const rank: Record<Severity, number> = { haute: 0, moyenne: 1, basse: 2 }

export async function buildWatch() {
  const now = Date.now()
  const today = new Date(now)
  const since30 = new Date(now - 30 * DAY)
  const since60 = new Date(now - 60 * DAY)
  const since90 = new Date(now - 90 * DAY)
  const since365 = new Date(now - 365 * DAY)

  const [stocks, sortieLines, openSorties, transfers, salesLines, deliveries, invoices, cancelled, openDocs, payments, customers, purchases, dues, ledger, cashMoves, docs90, stops, users, objectives] =
    await Promise.all([
      prisma.opsStock.findMany({ where: { onHand: { lt: 0 } }, select: { onHand: true, product: { select: { name: true } }, location: { select: { name: true } } } }),
      prisma.opsSortieLine.findMany({
        where: { qtyMissing: { gt: 0 }, sortie: { closedAt: { gte: since60 } } },
        select: { qtyMissing: true, product: { select: { name: true, costMillimes: true, unitsPerCarton: true } }, sortie: { select: { number: true, sellerUserId: true, closedAt: true } } },
      }),
      prisma.opsSortie.findMany({ where: { status: "ISSUED", createdAt: { lt: new Date(now - 36 * 3_600_000) } }, select: { number: true, sellerUserId: true, createdAt: true, van: { select: { name: true } } } }),
      prisma.opsTransfer
        .findMany({ where: { OR: [{ status: "ECART" }, { status: "SENT", sentAt: { lt: new Date(now - 3 * DAY) } }] }, select: { number: true, status: true, sentAt: true, from: { select: { name: true } }, to: { select: { name: true } } } })
        .catch(() => [] as Array<{ number: string; status: string; sentAt: Date; from: { name: string }; to: { name: string } }>),
      prisma.opsDocumentLine.findMany({
        where: { productId: { not: null }, document: { createdAt: { gte: since60 }, status: { not: "CANCELLED" }, kind: { in: ["TICKET", "DELIVERY", "INVOICE"] }, NOT: { kind: "INVOICE", sourceDocumentId: { not: null } } } },
        select: { qty: true, packSize: true, unitHtMillimes: true, costMillimes: true, product: { select: { name: true, sellMillimes: true, unitsPerCarton: true } }, document: { select: { number: true, sellerUserId: true } } },
      }),
      prisma.opsDocument.findMany({ where: { kind: "DELIVERY", status: { not: "CANCELLED" }, createdAt: { lt: new Date(now - 30 * DAY) } }, select: { id: true, number: true, createdAt: true, totalMillimes: true, sellerUserId: true, customer: { select: { name: true, taxId: true } } } }),
      invoicedDeliveryRows(),
      prisma.opsDocument.findMany({ where: { status: "CANCELLED", createdAt: { gte: since30 } }, select: { sellerUserId: true } }),
      prisma.opsDocument.findMany({
        where: { status: { not: "CANCELLED" }, kind: { in: ["TICKET", "DELIVERY", "INVOICE"] } },
        select: { id: true, kind: true, number: true, sourceDocumentId: true, customerId: true, sellerUserId: true, totalMillimes: true, paidMillimes: true, createdAt: true },
      }),
      prisma.opsPayment.findMany({ where: { dueDate: { not: null }, method: { in: ["TRAITE", "CHECK", "CREDIT"] } }, select: { documentId: true, method: true, amountMillimes: true, dueDate: true, reference: true } }),
      prisma.opsCustomer.findMany({ where: { active: true }, select: { id: true, name: true, paymentDays: true, creditLimitMillimes: true, sellerUserId: true, openedByUserId: true, openedAt: true } }),
      prisma.opsPurchase.findMany({
        where: { status: { not: "PAID" }, docKind: { not: "BR" } },
        select: { id: true, number: true, createdAt: true, dueDate: true, htMillimes: true, vatMillimes: true, landedMillimes: true, timbreMillimes: true, paidMillimes: true, rasMillimes: true, rasBp: true, supplier: { select: { name: true, paymentDays: true } } },
      }),
      prisma.opsPurchaseDue.findMany({ select: { purchaseId: true, dueDate: true, amountMillimes: true, method: true } }).catch(() => [] as Array<{ purchaseId: string; dueDate: Date; amountMillimes: number; method: string }>),
      prisma.opsLedgerLine.findMany({
        where: { account: { in: [OPS_ACCOUNTS.cash, OPS_ACCOUNTS.sellerCash, OPS_ACCOUNTS.bank, OPS_ACCOUNTS.wages] } },
        select: { account: true, debitMillimes: true, creditMillimes: true, createdAt: true },
      }),
      prisma.opsCashMove.findMany({ where: { createdAt: { gte: since30 }, cancelledAt: null }, select: { kind: true, amountMillimes: true, sellerUserId: true } }),
      prisma.opsDocument.findMany({
        where: { createdAt: { gte: since90 }, status: { not: "CANCELLED" }, kind: { in: ["TICKET", "DELIVERY", "INVOICE"] }, NOT: { kind: "INVOICE", sourceDocumentId: { not: null } } },
        select: { sellerUserId: true, customerId: true, channel: true, createdAt: true, htMillimes: true, lines: { select: { qty: true, unitHtMillimes: true, costMillimes: true } }, payments: { select: { method: true, amountMillimes: true } } },
      }),
      prisma.opsTourStop.findMany({ where: { visitedAt: { gte: since30 } }, select: { outcome: true, tour: { select: { sellerUserId: true } } } }),
      prisma.user.findMany({ select: { id: true, name: true, email: true } }),
      prisma.opsObjective.findMany({ where: { month: today.toISOString().slice(0, 7), period: "MONTH", sellerUserId: { not: null }, productId: null, metric: "TURNOVER" }, select: { sellerUserId: true, targetMillimes: true } }).catch(() => [] as Array<{ sellerUserId: string | null; targetMillimes: number }>),
    ])

  const nameOf = (id: string | null | undefined) => {
    const user = users.find((row) => row.id === id)
    return user?.name || user?.email?.split("@")[0] || "—"
  }
  const customerById = new Map(customers.map((customer) => [customer.id, customer]))
  const anomalies: Anomaly[] = []

  /* ---------- Stock ---------- */
  for (const row of stocks) {
    anomalies.push({ code: "STOCK_NEGATIF", domaine: "stock", gravite: "haute", titre: `Stock négatif : ${row.product.name}`, detail: `${row.onHand} pièce(s) à ${row.location.name}. Une sortie a été saisie sans entrée : vérifier les achats et les ventes.`, ref: row.location.name })
  }
  const missingBySeller = new Map<string, { value: number; sorties: Set<string>; items: Set<string> }>()
  for (const line of sortieLines) {
    const key = line.sortie.sellerUserId
    const row = missingBySeller.get(key) ?? { value: 0, sorties: new Set<string>(), items: new Set<string>() }
    row.value += Math.round((line.qtyMissing * line.product.costMillimes) / Math.max(1, line.product.unitsPerCarton))
    row.sorties.add(line.sortie.number)
    row.items.add(line.product.name)
    missingBySeller.set(key, row)
  }
  for (const [sellerId, row] of missingBySeller) {
    anomalies.push({
      code: "MANQUANT_VOITURE",
      domaine: "voitures",
      gravite: row.value > 100_000 || row.sorties.size >= 3 ? "haute" : "moyenne",
      titre: `Marchandise manquante au retour : ${nameOf(sellerId)}`,
      detail: `${row.sorties.size} arrêté(s) avec manquant sur 60 jours (${[...row.items].slice(0, 4).join(", ")}).`,
      montant: tnd(row.value),
      vendeur: nameOf(sellerId),
    })
  }
  for (const sortie of openSorties) {
    anomalies.push({ code: "BON_NON_ARRETE", domaine: "voitures", gravite: "moyenne", titre: `Bon de sortie non arrêté : ${sortie.number}`, detail: `${sortie.van.name}, ouvert le ${iso(sortie.createdAt)} : faire l'arrêté du soir (comptage et retour).`, ref: sortie.number, vendeur: nameOf(sortie.sellerUserId) })
  }
  for (const transfer of transfers) {
    anomalies.push(
      transfer.status === "ECART"
        ? { code: "TRANSFERT_ECART", domaine: "stock", gravite: "haute", titre: `Écart de transfert à régler : ${transfer.number}`, detail: `${transfer.from.name} → ${transfer.to.name} : reçu incomplet.`, ref: transfer.number }
        : { code: "TRANSFERT_BLOQUE", domaine: "stock", gravite: "moyenne", titre: `Transfert en transit depuis plus de 3 jours : ${transfer.number}`, detail: `${transfer.from.name} → ${transfer.to.name}, envoyé le ${iso(transfer.sentAt)} : réception à valider.`, ref: transfer.number },
    )
  }

  /* ---------- Prix ---------- */
  const belowCost = new Map<string, { count: number; loss: number; docs: Set<string> }>()
  const discounts = new Map<string, { count: number; gap: number }>()
  for (const line of salesLines) {
    const seller = line.document.sellerUserId
    if (line.costMillimes > 0 && line.unitHtMillimes < line.costMillimes) {
      const row = belowCost.get(seller) ?? { count: 0, loss: 0, docs: new Set<string>() }
      row.count += 1
      row.loss += (line.costMillimes - line.unitHtMillimes) * line.qty
      row.docs.add(line.document.number)
      belowCost.set(seller, row)
    }
    const list = Math.round((line.product.sellMillimes * line.packSize) / Math.max(1, line.product.unitsPerCarton))
    if (list > 0 && line.unitHtMillimes < list * 0.85) {
      const row = discounts.get(seller) ?? { count: 0, gap: 0 }
      row.count += 1
      row.gap += (list - line.unitHtMillimes) * line.qty
      discounts.set(seller, row)
    }
  }
  for (const [sellerId, row] of belowCost) {
    anomalies.push({ code: "VENTE_SOUS_COUT", domaine: "prix", gravite: "haute", titre: `Ventes sous le prix de revient : ${nameOf(sellerId)}`, detail: `${row.count} ligne(s) sur 60 jours (${[...row.docs].slice(0, 3).join(", ")}).`, montant: tnd(row.loss), vendeur: nameOf(sellerId) })
  }
  for (const [sellerId, row] of discounts) {
    if (row.count >= 3) anomalies.push({ code: "REMISES_FORTES", domaine: "prix", gravite: "moyenne", titre: `Remises de plus de 15 % : ${nameOf(sellerId)}`, detail: `${row.count} ligne(s) sur 60 jours, sous le prix catalogue.`, montant: tnd(row.gap), vendeur: nameOf(sellerId) })
  }

  /* ---------- Facturation ---------- */
  const invoiced = new Set(invoices.map((row) => row.sourceDocumentId))
  const notInvoiced = deliveries.filter((doc) => !invoiced.has(doc.id))
  if (notInvoiced.length) {
    const withTax = notInvoiced.filter((doc) => doc.customer?.taxId)
    anomalies.push({
      code: "BL_NON_FACTURES",
      domaine: "facturation",
      gravite: withTax.length ? "haute" : "moyenne",
      titre: `${notInvoiced.length} BL de plus de 30 jours sans facture`,
      detail: `${withTax.length} pour des clients avec matricule fiscal (facture obligatoire). Plus anciens : ${notInvoiced
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .slice(0, 4)
        .map((doc) => `${doc.number} (${doc.customer?.name ?? "?"})`)
        .join(", ")}.`,
      montant: tnd(notInvoiced.reduce((sum, doc) => sum + doc.totalMillimes, 0)),
    })
  }
  const cancelBySeller = new Map<string, number>()
  for (const row of cancelled) cancelBySeller.set(row.sellerUserId, (cancelBySeller.get(row.sellerUserId) ?? 0) + 1)
  for (const [sellerId, count] of cancelBySeller) {
    if (count >= 3) anomalies.push({ code: "ANNULATIONS", domaine: "facturation", gravite: count >= 6 ? "haute" : "moyenne", titre: `${count} pièces annulées en 30 jours : ${nameOf(sellerId)}`, detail: "Annulations fréquentes : vérifier les motifs.", vendeur: nameOf(sellerId) })
  }

  /* ---------- Créances et échéancier clients ---------- */
  const receivable = openDocs.filter((doc) => !(doc.kind === "DELIVERY" && invoiced.has(doc.id)) && doc.totalMillimes > doc.paidMillimes)
  const paymentsByDoc = new Map<string, typeof payments>()
  for (const payment of payments) {
    const list = paymentsByDoc.get(payment.documentId) ?? []
    list.push(payment)
    paymentsByDoc.set(payment.documentId, list)
  }
  type Due = { date: Date; montant: number; tiers: string; piece: string; mode: string; enRetardJours: number }
  const customerDues: Due[] = []
  for (const doc of receivable) {
    const open = doc.totalMillimes - doc.paidMillimes
    const planned = (paymentsByDoc.get(doc.id) ?? []).filter((payment) => payment.dueDate).sort((a, b) => (a.dueDate as Date).getTime() - (b.dueDate as Date).getTime())
    const customer = customerById.get(doc.customerId ?? "")
    let left = open
    for (const payment of planned) {
      if (left <= 0) break
      // Traite saisie à la vente sans montant : elle couvre le reste.
      const amount = Math.min(left, payment.amountMillimes > 0 ? payment.amountMillimes : left)
      left -= amount
      customerDues.push({ date: payment.dueDate as Date, montant: amount, tiers: customer?.name ?? "Client comptoir", piece: doc.number, mode: payment.method, enRetardJours: Math.max(0, Math.floor((now - (payment.dueDate as Date).getTime()) / DAY)) })
    }
    if (left > 0) {
      const date = new Date(doc.createdAt.getTime() + (customer?.paymentDays ?? 7) * DAY)
      customerDues.push({ date, montant: left, tiers: customer?.name ?? "Client comptoir", piece: doc.number, mode: "SOLDE", enRetardJours: Math.max(0, Math.floor((now - date.getTime()) / DAY)) })
    }
  }
  const lateTraites = customerDues.filter((due) => (due.mode === "TRAITE" || due.mode === "CHECK") && due.enRetardJours > 0)
  if (lateTraites.length) {
    anomalies.push({ code: "EFFETS_ECHUS", domaine: "créances", gravite: "haute", titre: `${lateTraites.length} traite(s) / chèque(s) échu(s) non encaissé(s)`, detail: lateTraites.slice(0, 4).map((due) => `${due.tiers} ${tnd(due.montant)} TND (${due.piece})`).join(", "), montant: tnd(lateTraites.reduce((sum, due) => sum + due.montant, 0)) })
  }
  const old = customerDues.filter((due) => due.enRetardJours > 60)
  if (old.length) {
    anomalies.push({ code: "CREANCES_60J", domaine: "créances", gravite: "haute", titre: `Créances en retard de plus de 60 jours`, detail: [...new Set(old.map((due) => due.tiers))].slice(0, 5).join(", "), montant: tnd(old.reduce((sum, due) => sum + due.montant, 0)) })
  }
  const openByCustomer = new Map<string, number>()
  for (const doc of receivable) if (doc.customerId) openByCustomer.set(doc.customerId, (openByCustomer.get(doc.customerId) ?? 0) + doc.totalMillimes - doc.paidMillimes)
  for (const [customerId, open] of openByCustomer) {
    const customer = customerById.get(customerId)
    if (customer && customer.creditLimitMillimes > 0 && open > customer.creditLimitMillimes) {
      anomalies.push({ code: "PLAFOND_DEPASSE", domaine: "créances", gravite: "moyenne", titre: `Plafond de crédit dépassé : ${customer.name}`, detail: `Doit ${tnd(open)} TND pour un plafond de ${tnd(customer.creditLimitMillimes)} TND.`, montant: tnd(open - customer.creditLimitMillimes), vendeur: nameOf(customer.sellerUserId) })
    }
  }

  /* ---------- Échéancier fournisseurs ---------- */
  const supplierDues: Due[] = []
  for (const purchase of purchases) {
    const open = purchaseOpen(purchase)
    if (open <= 0) continue
    const planned = dues.filter((due) => due.purchaseId === purchase.id).sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
    let paid = purchase.paidMillimes + purchase.rasMillimes
    let left = open
    if (planned.length) {
      for (const due of planned) {
        const covered = Math.min(paid, due.amountMillimes)
        paid -= covered
        const amount = Math.min(left, due.amountMillimes - covered)
        if (amount <= 0) continue
        left -= amount
        supplierDues.push({ date: due.dueDate, montant: amount, tiers: purchase.supplier.name, piece: purchase.number, mode: due.method, enRetardJours: Math.max(0, Math.floor((now - due.dueDate.getTime()) / DAY)) })
      }
    }
    if (left > 0) {
      const date = purchase.dueDate ?? new Date(purchase.createdAt.getTime() + purchase.supplier.paymentDays * DAY)
      supplierDues.push({ date, montant: left, tiers: purchase.supplier.name, piece: purchase.number, mode: "SOLDE", enRetardJours: Math.max(0, Math.floor((now - date.getTime()) / DAY)) })
    }
  }
  const lateSuppliers = supplierDues.filter((due) => due.enRetardJours > 0)
  if (lateSuppliers.length) {
    anomalies.push({ code: "FOURNISSEURS_ECHUS", domaine: "fournisseurs", gravite: lateSuppliers.some((due) => due.enRetardJours > 30) ? "haute" : "moyenne", titre: `Dettes fournisseurs échues`, detail: [...new Set(lateSuppliers.map((due) => due.tiers))].slice(0, 5).join(", "), montant: tnd(lateSuppliers.reduce((sum, due) => sum + due.montant, 0)) })
  }

  /* ---------- Caisse des vendeurs ---------- */
  const cashBySeller = new Map<string, number>()
  for (const doc of docs90) {
    if (doc.channel !== "TERRAIN" || doc.createdAt < since30 || doc.createdAt.getTime() > now - DAY) continue
    const cash = doc.payments.filter((payment) => payment.method === "CASH").reduce((sum, payment) => sum + payment.amountMillimes, 0)
    cashBySeller.set(doc.sellerUserId, (cashBySeller.get(doc.sellerUserId) ?? 0) + cash)
  }
  const remitted = new Map<string, number>()
  for (const move of cashMoves) if (move.kind === "REMITTANCE" && move.sellerUserId) remitted.set(move.sellerUserId, (remitted.get(move.sellerUserId) ?? 0) + move.amountMillimes)
  for (const [sellerId, cash] of cashBySeller) {
    const gap = cash - (remitted.get(sellerId) ?? 0)
    if (gap > 50_000) anomalies.push({ code: "ESPECES_NON_VERSEES", domaine: "caisse", gravite: gap > 500_000 ? "haute" : "moyenne", titre: `Espèces non versées : ${nameOf(sellerId)}`, detail: `Encaissé en espèces sur 30 jours (hors aujourd'hui) mais pas encore versé à la caisse.`, montant: tnd(gap), vendeur: nameOf(sellerId) })
  }

  /* ---------- Trésorerie ---------- */
  const treasuryAccounts = new Set<string>([OPS_ACCOUNTS.cash, OPS_ACCOUNTS.sellerCash, OPS_ACCOUNTS.bank])
  const balanceOf = (account: string) => ledger.filter((line) => line.account === account).reduce((sum, line) => sum + line.debitMillimes - line.creditMillimes, 0)
  const opening = [...treasuryAccounts].reduce((sum, account) => sum + balanceOf(account), 0)
  const past = new Map<string, { entrees: number; sorties: number }>()
  for (const line of ledger) {
    if (!treasuryAccounts.has(line.account) || line.createdAt < new Date(now - 12 * 7 * DAY)) continue
    const key = weekKey(line.createdAt)
    const row = past.get(key) ?? { entrees: 0, sorties: 0 }
    row.entrees += line.debitMillimes
    row.sorties += line.creditMillimes
    past.set(key, row)
  }
  const monthlyWages = (() => {
    const lines = ledger.filter((line) => line.account === OPS_ACCOUNTS.wages && line.createdAt >= since90)
    return lines.reduce((sum, line) => sum + line.debitMillimes - line.creditMillimes, 0) / 3
  })()
  const weeks: string[] = []
  for (let index = 0; index < 13; index += 1) weeks.push(weekKey(new Date(now + index * 7 * DAY)))
  const inflows = new Map<string, number>()
  const outflows = new Map<string, number>()
  const bucket = (date: Date) => (date.getTime() < now ? weeks[0] : weekKey(date))
  // Prudence : une créance en retard de plus de 60 jours n'est pas comptée comme rentrée.
  for (const due of customerDues) if (due.enRetardJours <= 60) inflows.set(bucket(due.date), (inflows.get(bucket(due.date)) ?? 0) + due.montant)
  for (const due of supplierDues) outflows.set(bucket(due.date), (outflows.get(bucket(due.date)) ?? 0) + due.montant)
  if (monthlyWages > 0) {
    for (const week of weeks) {
      const start = new Date(`${week}T12:00:00`)
      const end = new Date(start.getTime() + 6 * DAY)
      // Salaires payés en fin de mois : la semaine qui contient le dernier jour du mois.
      const lastDay = new Date(start.getFullYear(), start.getMonth() + 1, 0, 12)
      if (lastDay >= start && lastDay <= end) outflows.set(week, (outflows.get(week) ?? 0) + Math.round(monthlyWages))
    }
  }
  const forecast = projectCash(opening, weeks, inflows, outflows).map((row) => ({ semaine: row.semaine, entrees: tnd(row.entrees), sorties: tnd(row.sorties), solde: tnd(row.solde) }))
  const lowest = forecast.reduce((min, row) => (row.solde < min.solde ? row : min), forecast[0] ?? { semaine: "", solde: tnd(opening), entrees: 0, sorties: 0 })
  if (lowest && lowest.solde < 0) {
    anomalies.push({ code: "TRESORERIE_NEGATIVE", domaine: "caisse", gravite: "haute", titre: `Trésorerie prévue négative la semaine du ${lowest.semaine}`, detail: `Solde prévu ${lowest.solde} TND : relancer les encaissements ou décaler des paiements fournisseurs.`, montant: lowest.solde })
  }

  /* ---------- Vendeurs ---------- */
  const sellerIds = [...new Set(docs90.map((doc) => doc.sellerUserId))]
  const objectiveOf = new Map(objectives.map((row) => [row.sellerUserId, row.targetMillimes]))
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1)
  const sellers = sellerIds.map((sellerId) => {
    const mine = docs90.filter((doc) => doc.sellerUserId === sellerId)
    const last30 = mine.filter((doc) => doc.createdAt >= since30)
    const ht = (rows: typeof mine) => rows.reduce((sum, doc) => sum + doc.htMillimes, 0)
    const margin = (rows: typeof mine) => rows.reduce((sum, doc) => sum + doc.lines.reduce((s, line) => s + (line.unitHtMillimes - line.costMillimes) * line.qty, 0), 0)
    const visits = stops.filter((stop) => stop.tour.sellerUserId === sellerId)
    const clientsDebt = receivable.filter((doc) => doc.sellerUserId === sellerId)
    const month = mine.filter((doc) => doc.createdAt >= monthStart)
    const target = objectiveOf.get(sellerId) ?? 0
    return {
      vendeur: nameOf(sellerId),
      caHt30j: tnd(ht(last30)),
      caHt90j: tnd(ht(mine)),
      margePct30j: ht(last30) > 0 ? r1((margin(last30) * 100) / ht(last30)) : 0,
      ventes30j: last30.length,
      panierMoyen30j: last30.length ? tnd(ht(last30) / last30.length) : 0,
      clientsActifs30j: new Set(last30.map((doc) => doc.customerId).filter(Boolean)).size,
      nouveauxClients90j: customers.filter((customer) => customer.openedByUserId === sellerId && customer.openedAt && customer.openedAt >= since90).length,
      visites30j: visits.length,
      tauxDeVentePct: visits.length ? r1((visits.filter((stop) => stop.outcome === "SALE").length * 100) / visits.length) : null,
      objectifMois: target ? tnd(target) : null,
      realiseMoisPct: target ? r1((ht(month) * 100) / target) : null,
      creancesClients: tnd(clientsDebt.reduce((sum, doc) => sum + doc.totalMillimes - doc.paidMillimes, 0)),
      anomalies: anomalies.filter((row) => row.vendeur === nameOf(sellerId)).map((row) => row.code),
    }
  })

  const nextDays = (list: Due[], days: number) => list.filter((due) => due.enRetardJours === 0 && due.date.getTime() <= now + days * DAY)
  const dueRow = (due: Due) => ({ date: iso(due.date), tiers: due.tiers, piece: due.piece, mode: due.mode, montant: tnd(due.montant), enRetardJours: due.enRetardJours })
  const sum = (list: Due[]) => tnd(list.reduce((total, due) => total + due.montant, 0))

  return {
    calculeLe: today.toLocaleString("fr-FR", { timeZone: "Africa/Tunis" }),
    anomalies: anomalies.sort((a, b) => rank[a.gravite] - rank[b.gravite] || (b.montant ?? 0) - (a.montant ?? 0)),
    tresorerie: {
      soldeActuel: tnd(opening),
      detail: { caisse: tnd(balanceOf(OPS_ACCOUNTS.cash)), especesVendeurs: tnd(balanceOf(OPS_ACCOUNTS.sellerCash)), banque: tnd(balanceOf(OPS_ACCOUNTS.bank)) },
      historique: [...past].sort().map(([semaine, row]) => ({ semaine, entrees: tnd(row.entrees), sorties: tnd(row.sorties) })),
      prevision: forecast,
      semaineLaPlusTendue: lowest ? { semaine: lowest.semaine, solde: lowest.solde } : null,
      salairesMensuelsEstimes: tnd(monthlyWages),
    },
    echeances: {
      clients: {
        enRetard: sum(customerDues.filter((due) => due.enRetardJours > 0)),
        sous7j: sum(nextDays(customerDues, 7)),
        sous30j: sum(nextDays(customerDues, 30)),
        liste: customerDues.sort((a, b) => a.date.getTime() - b.date.getTime()).filter((due) => due.date.getTime() <= now + 90 * DAY).slice(0, 80).map(dueRow),
      },
      fournisseurs: {
        enRetard: sum(supplierDues.filter((due) => due.enRetardJours > 0)),
        sous7j: sum(nextDays(supplierDues, 7)),
        sous30j: sum(nextDays(supplierDues, 30)),
        liste: supplierDues.sort((a, b) => a.date.getTime() - b.date.getTime()).filter((due) => due.date.getTime() <= now + 90 * DAY).slice(0, 80).map(dueRow),
      },
    },
    vendeurs: sellers.sort((a, b) => b.caHt30j - a.caHt30j),
    // Base d'un an pour juger les retards (recul suffisant).
    recul: iso(since365),
  }
}

export type Watch = Awaited<ReturnType<typeof buildWatch>>

/** Mémoire : un instantané par jour, pour suivre l'évolution (anomalies, trésorerie, créances). */
export async function saveWatchSnapshot(userId = "system") {
  const watch = await buildWatch()
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  await prisma.opsAiReport.deleteMany({ where: { kind: "VEILLE", createdAt: { gte: start } } })
  await prisma.opsAiReport.create({ data: { kind: "VEILLE", title: "Veille du jour", payload: watch as object, engine: "regles", createdByUserId: userId } })
  return watch
}

/** Évolution sur les derniers instantanés gardés (pour l'IA et les écrans). */
export async function watchHistory(limit = 30) {
  const rows = await prisma.opsAiReport.findMany({ where: { kind: "VEILLE" }, orderBy: { createdAt: "desc" }, take: limit, select: { createdAt: true, payload: true } }).catch(() => [])
  return rows
    .map((row) => {
      const data = row.payload as unknown as Watch
      return {
        jour: iso(row.createdAt),
        anomaliesHautes: data.anomalies?.filter((item) => item.gravite === "haute").length ?? 0,
        anomalies: data.anomalies?.length ?? 0,
        tresorerie: data.tresorerie?.soldeActuel ?? null,
        creancesEnRetard: data.echeances?.clients.enRetard ?? null,
        dettesEchues: data.echeances?.fournisseurs.enRetard ?? null,
      }
    })
    .reverse()
}

/* ---------- Décisions de la direction sur les anomalies ---------- */

/** Clé stable d'une anomalie : son code et ce qu'elle vise (pièce, vendeur ou titre). */
export function anomalyKey(row: Pick<Anomaly, "code" | "ref" | "vendeur" | "titre">) {
  return `${row.code}|${row.ref ?? row.vendeur ?? row.titre}`.slice(0, 191)
}

/** Empreinte : le montant arrondi au dinar (une anomalie qui grossit n'est plus la même). */
export function anomalyFingerprint(row: Pick<Anomaly, "montant" | "detail">) {
  return row.montant != null ? String(Math.round(row.montant)) : row.detail.slice(0, 60)
}

export type Decision = { key: string; fingerprint: string; status: string; until: Date | null; reason: string | null; userId: string; createdAt: Date }
export type DecidedAnomaly = Anomaly & {
  key: string
  etat: "active" | "justifiee" | "reportee"
  decision?: { status: string; reason: string | null; userId: string; createdAt: Date; until: Date | null }
  /** Justifiée autrefois mais le montant a changé depuis : elle revient. */
  changee?: boolean
}

/** Applique la dernière décision de chaque anomalie : justifiée (même empreinte), reportée (avant la date), sinon active. */
export function applyDecisions(anomalies: Anomaly[], decisions: Decision[], now = new Date()): DecidedAnomaly[] {
  const latest = new Map<string, Decision>()
  for (const decision of [...decisions].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())) latest.set(decision.key, decision)
  return anomalies.map((row) => {
    const key = anomalyKey(row)
    const decision = latest.get(key)
    if (!decision) return { ...row, key, etat: "active" as const }
    const info = { status: decision.status, reason: decision.reason, userId: decision.userId, createdAt: decision.createdAt, until: decision.until }
    if (decision.status === "REPORTEE" && decision.until && decision.until > now) return { ...row, key, etat: "reportee" as const, decision: info }
    if (decision.status === "JUSTIFIEE") {
      if (decision.fingerprint === anomalyFingerprint(row)) return { ...row, key, etat: "justifiee" as const, decision: info }
      return { ...row, key, etat: "active" as const, decision: info, changee: true }
    }
    return { ...row, key, etat: "active" as const }
  })
}

export async function loadDecisions() {
  return prisma.opsWatchDecision.findMany({ where: { createdAt: { gte: new Date(Date.now() - 365 * 86_400_000) } } }).catch(() => [] as Decision[])
}

/** Anomalies d'hier qui ont disparu aujourd'hui : résolues (par l'app ou hors de l'app). */
export async function recentlyResolved(current: Anomaly[]) {
  const previous = await prisma.opsAiReport
    .findMany({ where: { kind: "VEILLE", createdAt: { gte: new Date(Date.now() - 8 * 86_400_000) } }, orderBy: { createdAt: "desc" }, take: 8, select: { payload: true, createdAt: true } })
    .catch(() => [])
  const now = new Set(current.map(anomalyKey))
  const seen = new Map<string, { row: Anomaly; lastSeen: Date }>()
  for (const snapshot of previous) {
    for (const row of ((snapshot.payload as unknown as Watch).anomalies ?? []) as Anomaly[]) {
      const key = anomalyKey(row)
      if (!now.has(key) && !seen.has(key)) seen.set(key, { row, lastSeen: snapshot.createdAt })
    }
  }
  return [...seen.values()].slice(0, 20)
}
