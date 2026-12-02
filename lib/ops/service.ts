import { Prisma } from "@prisma/client"
import type { OpsActivity, OpsDocKind, OpsPayMethod } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { DEFAULT_BONUS, DEFAULT_PAYROLL, OPS_ACCOUNTS, type BonusConfig, type PayrollConfig } from "@/lib/ops/config"
import { lineVatMillimes, priceSale, paymentStatus } from "@/lib/ops/tax"
import { nextAverageCost, reserveWeb, returnFromVan, sellFromLocation, transferToVan } from "@/lib/ops/stock"
import { landPurchase } from "@/lib/ops/landed"
import { applyDeal, rebateValue, type DealTier } from "@/lib/ops/supplier-deals"
import { avoirJournal, payslipJournal, saleJournal } from "@/lib/ops/journal"
import { monthlyBonus, annualComplement, teamBonus, type MarginSlice } from "@/lib/ops/bonus"
import { draftPayslip } from "@/lib/ops/payroll"
import { canSeeCustomer, canSeeLocation } from "@/lib/ops/access"
import { assertFlag, getOpsContext, type OpsContext } from "@/lib/ops/context"
import { opTime } from "@/lib/ops/field-ops"
import { listPrice } from "@/lib/ops/pricing"
import { costIn, lineLabel, packSizeFor, perCarton, priceIn, sellsByUnit, type SaleUnit } from "@/lib/ops/packaging"
import bcrypt from "bcryptjs"
import { nextInSeries, withNumberRetry } from "@/lib/ops/numbering"
import { returnableLines, returnPrice } from "@/lib/ops/returns"
import { saleActivity } from "@/lib/ops/activities"
import { loadWithholdingRules, findRule } from "@/lib/ops/withholding-store"
import { saleWithholding } from "@/lib/ops/withholding"
import { dayTourOf, tourCoversSale, tourPhase } from "@/lib/ops/tour-day"
import { canOpenPage } from "@/lib/ops/pages"
import { methodAllowedFor, saleStatusOf } from "@/lib/ops/customer-health"
import { distanceMeters } from "@/lib/ops/live"

export function monthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
}

export function asBonus(value: unknown): BonusConfig {
  if (!value || typeof value !== "object") return DEFAULT_BONUS
  return { ...DEFAULT_BONUS, ...(value as BonusConfig) }
}

export function asPayroll(value: unknown): PayrollConfig {
  if (!value || typeof value !== "object") return DEFAULT_PAYROLL
  return { ...DEFAULT_PAYROLL, ...(value as PayrollConfig) }
}

export async function getOpsSettings() {
  const row = await prisma.opsSettings.findUnique({ where: { id: "default" } })
  if (row) return row
  return prisma.opsSettings.create({
    data: {
      id: "default",
      bonusConfig: DEFAULT_BONUS,
      payrollConfig: DEFAULT_PAYROLL,
      legalName: "Amen Global Assistance",
      legalCity: "Tunis",
      elfatooraMode: "OFF",
    },
  })
}

function stampFor(kind: OpsDocKind, timbre: number) {
  return kind === "DELIVERY" ? 0 : timbre
}

async function nextDocNumber(tx: Prisma.TransactionClient) {
  const year = new Date().getFullYear()
  const prefix = `AG-${year}-`
  const last = await tx.opsDocument.findFirst({
    where: { number: { startsWith: prefix } },
    orderBy: { number: "desc" },
    select: { number: true },
  })
  const seq = last ? Number(last.number.slice(prefix.length)) + 1 : 1
  return `${prefix}${String(Number.isFinite(seq) ? seq : 1).padStart(5, "0")}`
}

function countsAsPaid(method: OpsPayMethod, dueDate: Date | null) {
  if (method === "CASH" || method === "TRANSFER" || method === "WITHHOLDING") return true
  if (method === "CREDIT") return false
  if (!dueDate) return true
  return dueDate.getTime() <= Date.now()
}

export type SaleLinePayload = {
  productId?: string
  vehicleId?: string
  label?: string
  qty: number
  unitHtMillimes?: number
  /** Vente au carton (par défaut) ou à la pièce. */
  unit?: SaleUnit
  /** Conditionnement recopié tel quel (facture d'un BL). */
  packSize?: number
}

export type SalePaymentPayload = {
  method: OpsPayMethod
  amountMillimes: number
  dueDate?: string | null
  reference?: string
}

export type SalePayload = {
  kind: OpsDocKind
  activity: OpsActivity
  /** TERRAIN | MAGASIN | DROP | WEB */
  channel?: string
  customerId?: string | null
  locationId?: string | null
  tourId?: string | null
  sourceDocumentId?: string | null
  idempotencyKey?: string | null
  note?: string | null
  /** Stock déjà consommé (ex. réserve web shop) ou dropshipping. */
  skipStock?: boolean
  /** Heure réelle de la vente quand elle a été faite hors ligne (horodatage du téléphone, ms). */
  occurredAt?: number | string | null
  lines: SaleLinePayload[]
  payments: SalePaymentPayload[]
  /** Facture : retenue à la source du client (barème « VENTE ») cochée ou non ; vide = selon la fiche client. */
  withholding?: boolean | null
  /** Position du téléphone au moment de la vente (terrain). */
  geo?: { lat: number; lng: number; accuracy?: number | null } | null
}

/** Position de la vente et distance au client (si les deux sont connues). Valeurs absurdes ignorées. */
export function saleGeo(
  geo: SalePayload["geo"],
  customer: { lat: number | null; lng: number | null } | null | undefined,
): { geoLat?: number; geoLng?: number; geoAccuracyM?: number | null; geoDistanceM?: number | null } {
  if (!geo || !Number.isFinite(geo.lat) || !Number.isFinite(geo.lng) || Math.abs(geo.lat) > 90 || Math.abs(geo.lng) > 180) return {}
  const accuracy = geo.accuracy != null && Number.isFinite(geo.accuracy) ? Math.max(0, Math.round(geo.accuracy)) : null
  const distance =
    customer?.lat != null && customer?.lng != null ? Math.round(distanceMeters({ lat: geo.lat, lng: geo.lng }, { lat: customer.lat, lng: customer.lng })) : null
  return { geoLat: geo.lat, geoLng: geo.lng, geoAccuracyM: accuracy, geoDistanceM: distance }
}

/**
 * Vente terrain : le vendeur ambulant vend pendant sa tournée démarrée (compteur relevé), depuis la voiture de cette tournée.
 * Droit « Vendre sans tournée démarrée » : pas de contrôle (encadrement, Direction).
 */
async function withTerrainTour(actor: OpsContext, payload: SalePayload): Promise<SalePayload> {
  const channel = payload.channel || (payload.skipStock ? "DROP" : "TERRAIN")
  // Le canal suit l'écran : on ne contourne pas la tournée en se déclarant « magasin » ou « bureau ».
  if (channel === "MAGASIN" && !actor.canShop) throw new Error("Vente au comptoir réservée à la caisse magasin")
  if (channel === "BUREAU" && !canOpenPage(actor, "/ventes/nouvelle")) throw new Error("Saisie de bureau non autorisée")
  // Facture d'un BL, véhicule, prestation : ce n'est pas une vente depuis la voiture.
  const fromVan = !payload.skipStock && !payload.sourceDocumentId && payload.kind !== "SERVICE" && payload.lines.some((line) => line.productId)
  if (channel !== "TERRAIN" || !fromVan || actor.canSellWithoutTour) return payload
  // Vente déjà reçue (renvoi hors ligne) : rien à contrôler.
  if (payload.idempotencyKey && (await prisma.opsDocument.findUnique({ where: { idempotencyKey: payload.idempotencyKey }, select: { id: true } }))) return payload
  const at = payload.occurredAt ? opTime(payload.occurredAt) : new Date()
  const tour = await dayTourOf(actor.userId, at)
  if (!tourCoversSale(tour, at)) {
    throw new Error(tourPhase(tour) === "DONE" ? "Votre tournée est terminée : la vente n'est plus possible aujourd'hui" : "Démarrez d'abord votre tournée (Ma journée → Démarrer ma tournée)")
  }
  if (!actor.canStock && payload.locationId && payload.locationId !== tour!.locationId) {
    throw new Error("Vendez depuis la voiture de votre tournée")
  }
  return { ...payload, tourId: tour!.id, locationId: payload.locationId || tour!.locationId }
}

/** Document et modes de paiement selon les droits du vendeur (« Rôles & droits »). */
function assertSaleAllowed(ctx: OpsContext, payload: SalePayload) {
  if (ctx.role === "ADMIN") return
  if (payload.kind === "TICKET" && !ctx.canTicket) throw new Error("Tickets réservés à la caisse magasin : faites un BL ou une facture au nom du client")
  if (payload.kind === "DELIVERY" && !ctx.canDelivery) throw new Error("Vous n'êtes pas autorisé à émettre des BL")
  if (payload.kind === "INVOICE" && !ctx.canInvoice) throw new Error("Vous n'êtes pas autorisé à émettre des factures")
  // Facture d'un BL : les règlements du BL sont recopiés tels quels.
  if (payload.sourceDocumentId) return
  for (const payment of payload.payments) {
    if (payment.method === "CREDIT" && !ctx.canCredit) throw new Error("Vente à crédit non autorisée : encaissez le total")
    if ((payment.method === "CHECK" || payment.method === "TRAITE") && !ctx.canCheck) throw new Error("Paiement par chèque ou traite non autorisé")
    if (payment.method === "TRANSFER" && !ctx.canTransfer) throw new Error("Paiement par virement non autorisé")
  }
}

async function customerAllowed(ctx: OpsContext, customerId: string | null | undefined) {
  if (!customerId) return
  const customer = await prisma.opsCustomer.findUnique({ where: { id: customerId } })
  if (!customer) throw new Error("Client introuvable")
  const ok = canSeeCustomer({
    seeAll: ctx.seeAllClients,
    sellerUserId: ctx.userId,
    customerSellerUserId: customer.sellerUserId,
    customerZoneId: customer.zoneId,
    zoneIds: ctx.zoneIds,
    categories: ctx.categories,
    customerCategory: customer.category,
  })
  if (!ok) throw new Error("Ce client n'est pas dans votre zone")
}

export async function createSale(payload: SalePayload, ctx?: OpsContext) {
  const actor = ctx ?? (await getOpsContext())
  if (payload.skipStock) {
    assertFlag(actor.canSell || actor.canFinance || actor.canStock || actor.role === "ADMIN")
  } else {
    assertFlag(actor.canSell || actor.role === "ADMIN")
  }
  if (!payload.lines.length) throw new Error("Ajoutez au moins une ligne")
  await customerAllowed(actor, payload.customerId)
  if (!payload.skipStock && payload.locationId && !canSeeLocation(actor, payload.locationId)) {
    throw new Error("Vous ne pouvez pas vendre depuis cet emplacement")
  }
  assertSaleAllowed(actor, payload)
  payload = await withTerrainTour(actor, payload)
  // Statut commercial du client (direction) : vente bloquée, ou comptant seulement.
  const customerRow = payload.customerId
    ? await prisma.opsCustomer.findUnique({ where: { id: payload.customerId }, select: { saleStatus: true, lat: true, lng: true } })
    : null
  const customerStatus = customerRow && !payload.sourceDocumentId ? saleStatusOf(customerRow.saleStatus) : "NORMAL"
  const geo = saleGeo(payload.geo, customerRow)
  if (customerStatus === "BLOCKED") throw new Error("Vente bloquée pour ce client par la direction : encaissez seulement")
  if (customerStatus === "CASH_ONLY") {
    const refused = payload.payments.find((payment) => !methodAllowedFor(customerStatus, payment.method))
    if (refused) throw new Error("Client « comptant seulement » : ni crédit, ni chèque, ni traite")
  }

  return withNumberRetry(() =>
    prisma.$transaction(async (tx) => {
    if (payload.idempotencyKey) {
      const existing = await tx.opsDocument.findUnique({ where: { idempotencyKey: payload.idempotencyKey } })
      if (existing) return existing
    }

    const at = payload.occurredAt ? opTime(payload.occurredAt) : new Date()
    const settings = await tx.opsSettings.findUnique({ where: { id: "default" } })
    const timbreDefault = settings?.timbreMillimes ?? 1000
    const prepared: Array<{
      productId?: string
      vehicleId?: string
      label: string
      qty: number
      packSize?: number
      unitHtMillimes: number
      vatBp: number
      costMillimes: number
    }> = []

    const customerCategory = payload.customerId
      ? (await tx.opsCustomer.findUnique({ where: { id: payload.customerId }, select: { category: true } }))?.category ?? null
      : null
    for (const line of payload.lines) {
      const qty = Math.round(line.qty)
      if (qty <= 0) throw new Error("Quantité invalide")
      if (line.vehicleId) {
        const vehicle = await tx.opsVehicle.findUnique({
          where: { id: line.vehicleId },
          include: { charges: true },
        })
        if (!vehicle || vehicle.status !== "IN_STOCK") throw new Error("Véhicule indisponible")
        const charges = vehicle.charges.reduce((sum, charge) => sum + charge.amountMillimes, 0)
        prepared.push({
          vehicleId: vehicle.id,
          label: line.label || vehicle.label,
          qty: 1,
          unitHtMillimes: line.unitHtMillimes ?? vehicle.purchaseMillimes + charges,
          vatBp: 1900,
          costMillimes: vehicle.purchaseMillimes + charges,
        })
        await tx.opsVehicle.update({ where: { id: vehicle.id }, data: { status: "SOLD" } })
        continue
      }
      if (payload.kind === "SERVICE" && !line.productId) {
        prepared.push({
          label: line.label || "Prestation",
          qty,
          unitHtMillimes: line.unitHtMillimes ?? 0,
          vatBp: 1900,
          costMillimes: 0,
        })
        continue
      }
      if (payload.kind === "SERVICE" && line.productId) {
        const product = await tx.opsProduct.findUnique({ where: { id: line.productId } })
        if (!product) throw new Error("Prestation introuvable")
        prepared.push({
          productId: product.id,
          label: line.label || product.name,
          qty,
          unitHtMillimes: line.unitHtMillimes ?? product.sellMillimes,
          vatBp: product.vatBp,
          costMillimes: 0,
        })
        continue
      }
      if (!line.productId) throw new Error("Ligne sans article")
      const isDrop = payload.channel === "DROP" || payload.skipStock
      if (!isDrop && !payload.locationId) throw new Error("Choisissez le magasin, dépôt ou van")
      const product = await tx.opsProduct.findUnique({ where: { id: line.productId } })
      if (!product || !product.active) throw new Error("Article inactif")
      if (line.unit === "UNIT" && !line.packSize && !sellsByUnit(product)) throw new Error(`${product.name} ne se vend pas à la pièce`)
      const packSize = payload.sourceDocumentId && line.packSize ? Math.max(1, Math.round(line.packSize)) : packSizeFor(product, line.unit)
      const pieces = qty * packSize
      if (!isDrop && payload.locationId) {
        const stock = await tx.opsStock.findUnique({
          where: { productId_locationId: { productId: product.id, locationId: payload.locationId } },
        })
        const next = sellFromLocation(
          { onHand: stock?.onHand ?? 0, reserved: stock?.reserved ?? 0 },
          pieces,
        )
        await tx.opsStock.upsert({
          where: { productId_locationId: { productId: product.id, locationId: payload.locationId } },
          update: { onHand: next.onHand },
          create: { productId: product.id, locationId: payload.locationId, onHand: next.onHand, reserved: next.reserved },
        })
        await tx.opsStockMove.create({
          data: {
            productId: product.id,
            locationId: payload.locationId,
            qty: -pieces,
            reason: "SALE",
            ref: payload.idempotencyKey || undefined,
          },
        })
      }
      // Prix catalogue du canal : magasin (POS) au comptoir, sinon prix de gros.
      // Prix catalogue du canal et du conditionnement (carton, ou pièce calculée depuis le carton).
      const unit: SaleUnit = packSize === 1 && perCarton(product) > 1 ? "UNIT" : "CARTON"
      const catalogPrice = priceIn(listPrice(product, { channel: payload.channel, customerCategory }), product, unit)
      const unitCost = costIn(product.costMillimes, product, packSize)
      const unitPrice = line.unitHtMillimes ?? catalogPrice
      if (!payload.sourceDocumentId && unitPrice !== catalogPrice && actor.role !== "ADMIN") {
        if (!actor.canEditPrice) throw new Error(`Le prix de ${product.name} ne peut pas être modifié (${(catalogPrice / 1000).toFixed(3)} TND HT)`)
        if (unitCost > 0 && unitPrice < unitCost) throw new Error(`Prix de ${product.name} sous le prix de revient : refusé`)
      }
      prepared.push({
        productId: product.id,
        label: line.label || lineLabel(product.name, product, packSize),
        qty,
        packSize,
        unitHtMillimes: unitPrice,
        vatBp: product.vatBp,
        costMillimes: unitCost,
      })
    }

    // La retenue n'est pas un moyen de paiement : elle ne change pas la règle du timbre.
    const settled = payload.payments.filter((payment) => payment.method !== "WITHHOLDING")
    const bankOnly = settled.length > 0 && settled.every((payment) => payment.method === "TRANSFER")
    const totals = priceSale(
      prepared,
      stampFor(payload.kind, timbreDefault),
      payload.kind !== "DELIVERY" && !bankOnly,
    )
    const requested = payload.payments.map((payment) => ({
      method: payment.method,
      amountMillimes: Math.round(payment.amountMillimes),
      dueDate: payment.dueDate ? new Date(payment.dueDate) : null,
      reference: payment.reference || null,
    }))
    const specified = requested.filter((payment) => payment.amountMillimes > 0)
    const fillers = requested.filter((payment) => payment.amountMillimes <= 0)
    if (!specified.length && fillers[0]) fillers[0].amountMillimes = totals.totalMillimes
    else if (fillers[0]) {
      const used = specified.reduce((sum, payment) => sum + payment.amountMillimes, 0)
      fillers[0].amountMillimes = Math.max(0, totals.totalMillimes - used)
    }
    const payments = [...specified, ...fillers].filter((payment) => payment.amountMillimes > 0)
    const paid = payments.reduce(
      (sum, payment) => sum + (countsAsPaid(payment.method, payment.dueDate) ? payment.amountMillimes : 0),
      0,
    )
    if (paid > totals.totalMillimes) throw new Error("Encaissement supérieur au total")
    // Retenue à la source : décidée sur la facture (taux figé), jamais au-delà de ce que prévoit le barème.
    let withholdingBp: number | null = null
    if (payload.withholding != null && payload.kind === "INVOICE" && payload.customerId) {
      const rule = findRule(await loadWithholdingRules(), "VENTE", "VENTE")
      withholdingBp = payload.withholding && rule ? rule.rateBp : 0
      const expected = saleWithholding(rule, { withholdingBp, totalMillimes: totals.totalMillimes, htMillimes: totals.htMillimes })
      const declared = payments.filter((payment) => payment.method === "WITHHOLDING").reduce((sum, payment) => sum + payment.amountMillimes, 0)
      if (declared > expected + 5) throw new Error(`Retenue supérieure à celle du barème (${(expected / 1000).toFixed(3)} TND)`)
    }
    const withheldPaid = payments.filter((payment) => payment.method === "WITHHOLDING").reduce((sum, payment) => sum + payment.amountMillimes, 0)
    const bankPaid = payments
      .filter((payment) => payment.method === "TRANSFER" && countsAsPaid(payment.method, payment.dueDate))
      .reduce((sum, payment) => sum + payment.amountMillimes, 0)
    if (customerStatus === "CASH_ONLY") {
      const covered = payments.reduce((sum, payment) => sum + (payment.method === "CREDIT" ? 0 : payment.amountMillimes), 0)
      if (covered < totals.totalMillimes) throw new Error("Client « comptant seulement » : il doit payer le total maintenant")
    }
    if (!actor.canCredit && actor.role !== "ADMIN" && !payload.sourceDocumentId && payload.kind !== "AVOIR") {
      const covered = payments.reduce((sum, payment) => sum + (payment.method === "CREDIT" ? 0 : payment.amountMillimes), 0)
      if (covered < totals.totalMillimes) throw new Error("Vente à crédit non autorisée : le client doit payer le total")
    }
    const openDue = payments.find((payment) => !countsAsPaid(payment.method, payment.dueDate) && payment.dueDate)
    const number = await nextDocNumber(tx)
    if (payload.customerId) {
      const creditPortion = Math.max(0, totals.totalMillimes - paid)
      if (creditPortion > 0) {
        const customer = await tx.opsCustomer.findUnique({ where: { id: payload.customerId } })
        const limit = customer?.creditLimitMillimes ?? 0
        if (limit > 0) {
          const openDocs = await tx.opsDocument.findMany({
            where: {
              customerId: payload.customerId,
              status: { in: ["CONFIRMED", "PARTIAL"] },
              kind: { not: "AVOIR" },
            },
            select: { id: true, kind: true, invoicedById: true, totalMillimes: true, paidMillimes: true },
          })
          // Un BL repris dans une facture ne compte plus : c'est la facture qui porte la créance (sinon compté deux fois).
          const legacy = await tx.opsDocument.findMany({
            where: { kind: "INVOICE", status: { not: "CANCELLED" }, sourceDocumentId: { in: openDocs.filter((doc) => doc.kind === "DELIVERY").map((doc) => doc.id) } },
            select: { sourceDocumentId: true },
          })
          const linked = openDocs.map((doc) => doc.invoicedById).filter((id): id is string => Boolean(id))
          const live = new Set(
            linked.length ? (await tx.opsDocument.findMany({ where: { id: { in: linked }, status: { not: "CANCELLED" } }, select: { id: true } })).map((row) => row.id) : [],
          )
          const billed = new Set(legacy.map((row) => row.sourceDocumentId))
          const open = openDocs
            .filter((doc) => !(doc.kind === "DELIVERY" && ((doc.invoicedById && live.has(doc.invoicedById)) || billed.has(doc.id))))
            .reduce((sum, doc) => sum + Math.max(0, doc.totalMillimes - doc.paidMillimes), 0)
          if (open + creditPortion > limit) throw new Error("Plafond de crédit client dépassé")
        }
      }
    }
    const paidByBank = payments.some((payment) => payment.method === "TRANSFER" && countsAsPaid(payment.method, payment.dueDate))
    const terrainCash = (payload.channel || "TERRAIN") === "TERRAIN" && !paidByBank
    // Facture établie depuis un BL : la vente, la TVA et l'encaissement sont déjà passés sur le BL.
    // Seul le droit de timbre de la facture est nouveau.
    const fromDelivery = payload.kind === "INVOICE" && Boolean(payload.sourceDocumentId)
    const journal = fromDelivery
      ? totals.timbreMillimes > 0
        ? [
            { account: OPS_ACCOUNTS.customers, label: "Client (timbre)", debitMillimes: totals.timbreMillimes, creditMillimes: 0 },
            { account: OPS_ACCOUNTS.stamp, label: "Droit de timbre", debitMillimes: 0, creditMillimes: totals.timbreMillimes },
          ]
        : []
      : saleJournal({
          activity: payload.activity,
          htMillimes: totals.htMillimes,
          vatMillimes: totals.vatMillimes,
          timbreMillimes: totals.timbreMillimes,
          totalMillimes: totals.totalMillimes,
          paidMillimes: paid,
          paidByBank,
          cashAccount: terrainCash ? OPS_ACCOUNTS.sellerCash : undefined,
          bankMillimes: bankPaid,
          withheldMillimes: withheldPaid,
        })
    const doc = await tx.opsDocument.create({
      data: {
        number,
        kind: payload.kind,
        activity: payload.activity,
        channel: payload.channel || (payload.skipStock ? "DROP" : "TERRAIN"),
        status: paymentStatus(totals.totalMillimes, paid),
        customerId: payload.customerId || null,
        sellerUserId: actor.userId,
        locationId: payload.locationId || null,
        tourId: payload.tourId || null,
        sourceDocumentId: payload.sourceDocumentId || null,
        htMillimes: totals.htMillimes,
        vatMillimes: totals.vatMillimes,
        timbreMillimes: totals.timbreMillimes,
        totalMillimes: totals.totalMillimes,
        paidMillimes: paid,
        withholdingBp,
        dueDate: openDue?.dueDate ?? null,
        idempotencyKey: payload.idempotencyKey || null,
        note: payload.note || null,
        ...geo,
        createdAt: at,
        lines: { create: prepared },
        payments: { create: payments.map((payment) => ({ ...payment, paidAt: at })) },
        ledger: {
          create: journal.map((line) => ({
            month: monthKey(at),
            activity: payload.activity,
            account: line.account,
            label: line.label,
            debitMillimes: line.debitMillimes,
            creditMillimes: line.creditMillimes,
            ref: number,
          })),
        },
      },
    })
    if (payload.tourId && payload.customerId) {
      const stop = await tx.opsTourStop.findFirst({
        where: { tourId: payload.tourId, customerId: payload.customerId },
      })
      if (stop) {
        await tx.opsTourStop.update({
          where: { id: stop.id },
          data: {
            status: "VISITED",
            visitedAt: stop.visitedAt ?? at,
            outcome: "SALE",
            saleMillimes: stop.saleMillimes + totals.totalMillimes,
          },
        })
      }
      await tx.opsCustomer.update({
        where: { id: payload.customerId },
        data: { lastVisitAt: at },
      })
    }
    return doc
  }))
}

/**
 * Avoir sur retour : une ou plusieurs lignes, avec ou sans pièce d'origine.
 * - Avec pièce d'origine : client de la pièce, prix de la vente (pas le prix du jour), quantités limitées à ce qui
 *   a été vendu moins ce qui est déjà revenu, et l'avoir solde d'abord cette pièce (ou la facture qui reprend le BL).
 * - Article revendable : retour en stock à l'emplacement choisi ; abîmé ou périmé : pas de retour en stock.
 * - Prix différent de la vente ou du catalogue : seulement avec le droit « Modifier le prix ».
 */
export async function createCustomerReturn(input: {
  customerId?: string | null
  locationId: string
  sourceDocumentId?: string | null
  cashRefund: boolean
  reason?: string | null
  note?: string | null
  channel?: string | null
  lines: Array<{ productId: string; qty: number; unitHtMillimes?: number; unit?: SaleUnit; packSize?: number; restock?: boolean }>
}) {
  const ctx = await getOpsContext()
  if (!canSeeLocation(ctx, input.locationId)) throw new Error("Emplacement non autorisé")
  assertFlag(ctx.canSell || ctx.canStock)
  if (!input.lines.length) throw new Error("Ajoutez au moins une ligne")
  if (input.lines.length > 80) throw new Error("80 lignes au plus par avoir")
  const priceFree = ctx.role === "ADMIN" || ctx.canEditPrice
  return withNumberRetry(() =>
    prisma.$transaction(async (tx) => {
    const source = input.sourceDocumentId
      ? await tx.opsDocument.findUnique({ where: { id: input.sourceDocumentId }, include: { lines: true } })
      : null
    if (input.sourceDocumentId) {
      if (!source || source.kind === "AVOIR") throw new Error("Pièce d'origine introuvable")
      if (source.status === "CANCELLED") throw new Error(`La pièce ${source.number} est annulée : rien à reprendre`)
      if (input.customerId && source.customerId && input.customerId !== source.customerId) throw new Error(`L'avoir doit être au nom du client de la pièce ${source.number}`)
    }
    const customerId = input.customerId || source?.customerId || null
    if (input.customerId && !input.sourceDocumentId) {
      const customer = await tx.opsCustomer.findUnique({ where: { id: input.customerId }, select: { sellerUserId: true, zoneId: true, category: true } })
      if (!customer) throw new Error("Client introuvable")
      if (!canSeeCustomer({ seeAll: ctx.seeAllClients, sellerUserId: ctx.userId, customerSellerUserId: customer.sellerUserId, customerZoneId: customer.zoneId, zoneIds: ctx.zoneIds, categories: ctx.categories, customerCategory: customer.category })) throw new Error("Client non autorisé")
    }
    if (!customerId && !input.cashRefund) throw new Error("Sans client, l'avoir est remboursé en espèces")
    const customerCategory = customerId ? (await tx.opsCustomer.findUnique({ where: { id: customerId }, select: { category: true } }))?.category : null
    const previous = source
      ? await tx.opsDocumentLine.findMany({ where: { document: { sourceDocumentId: source.id, kind: "AVOIR", status: { not: "CANCELLED" } } } })
      : []
    const allowed = source ? new Map(returnableLines(source.lines, previous).map((row) => [row.productId, row])) : null
    const asked = new Map<string, number>()
    const prepared = []
    const activities: string[] = []
    for (const line of input.lines) {
      const qty = Math.round(line.qty)
      if (qty <= 0) throw new Error("Quantité invalide")
      const product = await tx.opsProduct.findUnique({ where: { id: line.productId } })
      if (!product) throw new Error("Article introuvable")
      const packSize = line.packSize ? Math.max(1, Math.round(line.packSize)) : packSizeFor(product, line.unit)
      const pieces = qty * packSize
      let unitHt: number
      if (allowed) {
        const origin = allowed.get(product.id)
        if (!origin) throw new Error(`${product.name} ne figure pas sur la pièce ${source?.number}`)
        const total = (asked.get(product.id) ?? 0) + pieces
        if (total > origin.pieces) throw new Error(`${product.name} : ${origin.pieces} pièce(s) au plus à reprendre sur ${source?.number} (déjà repris ou non vendu)`)
        asked.set(product.id, total)
        const originPrice = returnPrice(origin, packSize)
        unitHt = priceFree && line.unitHtMillimes != null ? Math.min(Math.max(0, Math.round(line.unitHtMillimes)), originPrice) : originPrice
      } else {
        const catalog = priceIn(listPrice(product, { channel: input.channel, customerCategory }), product, packSize === 1 ? "UNIT" : "CARTON")
        unitHt = priceFree && line.unitHtMillimes != null ? Math.max(0, Math.round(line.unitHtMillimes)) : catalog
      }
      if (line.restock !== false) {
        const stock = await tx.opsStock.findUnique({
          where: { productId_locationId: { productId: product.id, locationId: input.locationId } },
        })
        const onHand = (stock?.onHand ?? 0) + pieces
        await tx.opsStock.upsert({
          where: { productId_locationId: { productId: product.id, locationId: input.locationId } },
          update: { onHand },
          create: { productId: product.id, locationId: input.locationId, onHand, reserved: 0 },
        })
        await tx.opsStockMove.create({
          data: { productId: product.id, locationId: input.locationId, qty: pieces, reason: "RETURN" },
        })
      }
      activities.push(product.activity)
      prepared.push({
        productId: product.id,
        label: `${lineLabel(product.name, product, packSize)}${line.restock === false ? " (non remis en stock)" : ""}`,
        qty,
        packSize,
        unitHtMillimes: unitHt,
        vatBp: product.vatBp,
        costMillimes: costIn(product.costMillimes, product, packSize),
      })
    }
    const activity = (source?.activity ?? saleActivity(activities)) as OpsActivity
    const totals = priceSale(prepared, 0, false)
    const number = await nextDocNumber(tx)
    const journal = avoirJournal({
      htMillimes: totals.htMillimes,
      vatMillimes: totals.vatMillimes,
      totalMillimes: totals.totalMillimes,
      cashRefund: input.cashRefund,
    })
    const doc = await tx.opsDocument.create({
      data: {
        number,
        kind: "AVOIR",
        activity,
        channel: input.channel || source?.channel || "TERRAIN",
        status: "PAID",
        customerId,
        sellerUserId: ctx.userId,
        locationId: input.locationId,
        sourceDocumentId: input.sourceDocumentId || null,
        htMillimes: totals.htMillimes,
        vatMillimes: totals.vatMillimes,
        timbreMillimes: 0,
        totalMillimes: totals.totalMillimes,
        paidMillimes: totals.totalMillimes,
        note: [
          source ? `Avoir sur ${source.number}` : null,
          input.reason?.trim() || null,
          input.note?.trim() || null,
          input.cashRefund ? "Remboursement espèces" : "Imputé à l'encours",
        ]
          .filter(Boolean)
          .join(" · ")
          .slice(0, 500),
        lines: { create: prepared },
        ledger: {
          create: journal.map((line) => ({
            month: monthKey(),
            activity,
            account: line.account,
            label: line.label,
            debitMillimes: line.debitMillimes,
            creditMillimes: line.creditMillimes,
            ref: number,
          })),
        },
      },
    })
    if (!input.cashRefund && customerId && totals.totalMillimes > 0) {
      let left = totals.totalMillimes
      // Un BL déjà facturé : c'est la facture qui porte la créance.
      const target = source?.kind === "DELIVERY" && source.invoicedById ? source.invoicedById : source?.id
      const openDocs = target
        ? await tx.opsDocument.findMany({
            where: { id: target, customerId, status: { in: ["CONFIRMED", "PARTIAL"] }, kind: { not: "AVOIR" } },
          })
        : []
      const rest = await tx.opsDocument.findMany({
        where: {
          customerId,
          status: { in: ["CONFIRMED", "PARTIAL"] },
          kind: { not: "AVOIR" },
          // Les BL repris dans une facture ne portent plus la créance.
          NOT: { kind: "DELIVERY", invoicedById: { not: null } },
          ...(target ? { id: { not: target } } : {}),
        },
        orderBy: { createdAt: "asc" },
      })
      const pool = [...openDocs, ...rest]
      for (const open of pool) {
        if (left <= 0) break
        const due = Math.max(0, open.totalMillimes - open.paidMillimes)
        if (due <= 0) continue
        const take = Math.min(due, left)
        const nextPaid = open.paidMillimes + take
        await tx.opsDocument.update({
          where: { id: open.id },
          data: { paidMillimes: nextPaid, status: paymentStatus(open.totalMillimes, nextPaid) },
        })
        await tx.opsPayment.create({
          data: { documentId: open.id, method: "CREDIT", amountMillimes: take, reference: number },
        })
        left -= take
      }
    }
    return doc
  }))
}

/** Facturer un BL : nouvelle facture liée, sans re-sortie stock. */
export async function invoiceFromDelivery(deliveryId: string) {
  const [invoice] = await invoiceDeliveries([deliveryId])
  return invoice
}

/**
 * Facturer plusieurs BL : une facture par client, qui reprend toutes les lignes de ses BL (sans nouvelle sortie de stock)
 * et les paiements déjà reçus. Chaque BL garde le lien vers sa facture (il n'est plus « à facturer » ni compté en créance).
 */
export async function invoiceDeliveries(deliveryIds: string[]) {
  const ctx = await getOpsContext()
  assertFlag(ctx.canSell || ctx.canFinance)
  const ids = [...new Set(deliveryIds)].slice(0, 100)
  if (!ids.length) throw new Error("Cochez au moins un BL")
  const sources = await prisma.opsDocument.findMany({ where: { id: { in: ids } }, include: { lines: true, payments: true }, orderBy: { createdAt: "asc" } })
  if (sources.length !== ids.length || sources.some((doc) => doc.kind !== "DELIVERY")) throw new Error("Sélectionnez seulement des bons de livraison")
  const cancelled = sources.find((doc) => doc.status === "CANCELLED")
  if (cancelled) throw new Error(`BL annulé : ${cancelled.number}`)
  const { invoicedDeliveryIds } = await import("@/lib/ops/invoiced")
  const done = await invoicedDeliveryIds()
  const already = sources.find((doc) => done.has(doc.id))
  if (already) throw new Error(`Déjà facturé : ${already.number}`)
  const noCustomer = sources.find((doc) => !doc.customerId)
  if (noCustomer && sources.length > 1) throw new Error(`BL sans client (${noCustomer.number}) : facturez-le seul`)

  const groups = new Map<string, typeof sources>()
  for (const doc of sources) {
    const key = `${doc.customerId ?? doc.id}|${doc.activity}`
    groups.set(key, [...(groups.get(key) ?? []), doc])
  }
  const invoices = []
  for (const group of groups.values()) {
    const first = group[0]
    const invoice = await createSale(
      {
        kind: "INVOICE",
        activity: first.activity,
        channel: first.channel,
        customerId: first.customerId,
        locationId: first.locationId,
        tourId: group.length === 1 ? first.tourId : null,
        // Lien vers le premier BL : la facture n'est pas comptée une seconde fois dans le chiffre d'affaires.
        sourceDocumentId: first.id,
        skipStock: true,
        note: group.length === 1 ? `Facture du BL ${first.number}` : `Facture des BL ${group.map((doc) => doc.number).join(", ")}`,
        lines: group.flatMap((doc) =>
          doc.lines.map((line) => ({
            productId: line.productId || undefined,
            vehicleId: line.vehicleId || undefined,
            label: group.length > 1 ? `${line.label} (BL ${doc.number})`.slice(0, 190) : line.label,
            qty: line.qty,
            packSize: line.packSize,
            unitHtMillimes: line.unitHtMillimes,
          })),
        ),
        payments: group.flatMap((doc) =>
          doc.payments.map((payment) => ({
            method: payment.method,
            amountMillimes: payment.amountMillimes,
            dueDate: payment.dueDate?.toISOString().slice(0, 10) || null,
            reference: payment.reference || undefined,
          })),
        ),
      },
      ctx,
    )
    await prisma.opsDocument.updateMany({ where: { id: { in: group.map((doc) => doc.id) } }, data: { invoicedById: invoice.id } })
    invoices.push(invoice)
  }
  return invoices
}

export async function addPayment(documentId: string, payment: SalePaymentPayload, options: { paidAt?: Date } = {}) {
  const paidAt = options.paidAt ?? new Date()
  const ctx = await getOpsContext()
  assertFlag(ctx.canSell || ctx.canFinance)
  return prisma.$transaction(async (tx) => {
    const doc = await tx.opsDocument.findUnique({ where: { id: documentId } })
    if (!doc || doc.status === "CANCELLED") throw new Error("Document introuvable")
    if (!ctx.seeAllClients && !ctx.canFinance && doc.sellerUserId !== ctx.userId) {
      throw new Error("Droit insuffisant")
    }
    const due = payment.dueDate ? new Date(payment.dueDate) : null
    const amount = Math.round(payment.amountMillimes)
    if (amount <= 0) throw new Error("Montant invalide")
    const counts = countsAsPaid(payment.method, due)
    const paid = doc.paidMillimes + (counts ? amount : 0)
    if (paid > doc.totalMillimes) throw new Error("Encaissement supérieur au reste dû")
    await tx.opsPayment.create({
      data: { documentId, method: payment.method, amountMillimes: amount, dueDate: due, reference: payment.reference, paidAt },
    })
    if (counts) {
      const account =
        payment.method === "WITHHOLDING"
          ? OPS_ACCOUNTS.withholdingSuffered
          : payment.method === "TRANSFER"
            ? OPS_ACCOUNTS.bank
            : doc.channel === "TERRAIN" && payment.method === "CASH"
              ? OPS_ACCOUNTS.sellerCash
              : OPS_ACCOUNTS.cash
      await tx.opsLedgerLine.createMany({
        data: [
          {
            month: monthKey(paidAt),
            activity: doc.activity,
            account,
            label: payment.method === "WITHHOLDING" ? "Retenue à la source subie" : "Encaissement",
            debitMillimes: amount,
            creditMillimes: 0,
            documentId,
            ref: doc.number,
          },
          {
            month: monthKey(paidAt),
            activity: doc.activity,
            account: "411",
            label: "Client",
            debitMillimes: 0,
            creditMillimes: amount,
            documentId,
            ref: doc.number,
          },
        ],
      })
    }
    return tx.opsDocument.update({
      where: { id: documentId },
      data: {
        paidMillimes: paid,
        status: paymentStatus(doc.totalMillimes, paid),
        dueDate: counts ? doc.dueDate : due ?? doc.dueDate,
      },
    })
  })
}

export async function moveStock(input: { productId: string; fromId: string; toId: string; qty: number; back?: boolean }) {
  const ctx = await getOpsContext()
  assertFlag(ctx.canStock)
  if (!canSeeLocation(ctx, input.fromId) || !canSeeLocation(ctx, input.toId)) throw new Error("Emplacement non autorisé")
  return prisma.$transaction(async (tx) => {
    const [from, to] = await Promise.all([
      tx.opsStock.findUnique({ where: { productId_locationId: { productId: input.productId, locationId: input.fromId } } }),
      tx.opsStock.findUnique({ where: { productId_locationId: { productId: input.productId, locationId: input.toId } } }),
    ])
    const left = { onHand: from?.onHand ?? 0, reserved: from?.reserved ?? 0 }
    const right = { onHand: to?.onHand ?? 0, reserved: to?.reserved ?? 0 }
    const next = input.back ? returnFromVan(right, left, input.qty) : transferToVan(left, right, input.qty)
    const fromNext = input.back ? next.van : next.depot
    const toNext = input.back ? next.depot : next.van
    await tx.opsStock.upsert({
      where: { productId_locationId: { productId: input.productId, locationId: input.fromId } },
      update: fromNext,
      create: { productId: input.productId, locationId: input.fromId, ...fromNext },
    })
    await tx.opsStock.upsert({
      where: { productId_locationId: { productId: input.productId, locationId: input.toId } },
      update: toNext,
      create: { productId: input.productId, locationId: input.toId, ...toNext },
    })
    await tx.opsStockMove.createMany({
      data: [
        { productId: input.productId, locationId: input.fromId, qty: -input.qty, reason: "TRANSFER_OUT" },
        { productId: input.productId, locationId: input.toId, qty: input.qty, reason: "TRANSFER_IN" },
      ],
    })
  })
}

export async function reserveForWeb(productId: string, qty: number, ref: string) {
  const ctx = await getOpsContext()
  assertFlag(ctx.canStock || ctx.canSell)
  const depot = await prisma.opsLocation.findFirst({ where: { kind: "DEPOT", active: true } })
  if (!depot) throw new Error("Aucun dépôt")
  return prisma.$transaction(async (tx) => {
    const stock = await tx.opsStock.findUnique({
      where: { productId_locationId: { productId, locationId: depot.id } },
    })
    const next = reserveWeb({ onHand: stock?.onHand ?? 0, reserved: stock?.reserved ?? 0 }, qty)
    await tx.opsStock.upsert({
      where: { productId_locationId: { productId, locationId: depot.id } },
      update: { reserved: next.reserved },
      create: { productId, locationId: depot.id, onHand: next.onHand, reserved: next.reserved },
    })
    await tx.opsStockMove.create({
      data: { productId, locationId: depot.id, qty, reason: "WEB_RESERVE", ref },
    })
  })
}

export async function createPurchase(input: {
  supplierId: string
  activity: OpsActivity
  currency: string
  fxMillimesPerUnit: number
  feesMillimes: number
  locationId: string
  htMillimes?: number
  vatMillimes?: number
  docKind?: string
  invoiceRef?: string | null
  category?: string
  rasBp?: number
  dueDate?: Date | null
  note?: string | null
  /** `unit` : quantité saisie en cartons (par défaut) ou en pièces. */
  lines: Array<{ productId: string; qty: number; unitForeignMilli: number; vatBp?: number; unit?: SaleUnit }>
  timbreMillimes?: number
}) {
  const ctx = await getOpsContext()
  assertFlag(ctx.canPurchases)
  if (!input.lines.length) throw new Error("Ajoutez au moins une ligne d'achat")
  const start = new Date()
  start.setDate(1)
  start.setHours(0, 0, 0, 0)
  return withNumberRetry(() =>
    prisma.$transaction(async (tx) => {
    const preview = landPurchase(input.lines, input.fxMillimesPerUnit, input.feesMillimes)
    const enriched = []
    for (let index = 0; index < input.lines.length; index += 1) {
      const line = input.lines[index]
      const landedLine = preview.lines[index]
      const deal = await tx.opsSupplierDeal.findFirst({
        where: { supplierId: input.supplierId, active: true, OR: [{ productId: line.productId }, { productId: null }] },
      })
      const tiers = (deal?.tiers as DealTier[] | null) ?? []
      const previous = await tx.opsPurchaseLine.aggregate({
        where: {
          productId: line.productId,
          purchase: { supplierId: input.supplierId, createdAt: { gte: start }, NOT: { docKind: "BR", invoicedById: { not: null } } },
        },
        _sum: { qty: true, freeQty: true },
      })
      const cumulative = (previous._sum.qty ?? 0) + line.qty
      const granted = applyDeal(cumulative, tiers)
      const freeQty = Math.max(0, granted.freeQty - (previous._sum.freeQty ?? 0))
      const rebate = rebateValue(landedLine.goodsMillimes, granted.rebateBp)
      const goodsNet = Math.max(0, landedLine.goodsMillimes - rebate)
      const landedMillimes = goodsNet + landedLine.feeMillimes
      const product = await tx.opsProduct.findUnique({ where: { id: line.productId } })
      if (!product) throw new Error("Article introuvable")
      // Stock en pièces, prix de revient par carton : la valeur reçue est ramenée au carton.
      const packSize = packSizeFor(product, line.unit)
      const inPieces = (line.qty + freeQty) * packSize
      const onHand = await tx.opsStock.aggregate({ where: { productId: line.productId }, _sum: { onHand: true } })
      const nextCost = nextAverageCost(onHand._sum.onHand ?? 0, product.costMillimes, inPieces, landedMillimes * perCarton(product))
      await tx.opsProduct.update({ where: { id: product.id }, data: { costMillimes: nextCost } })
      const stock = await tx.opsStock.findUnique({
        where: { productId_locationId: { productId: line.productId, locationId: input.locationId } },
      })
      await tx.opsStock.upsert({
        where: { productId_locationId: { productId: line.productId, locationId: input.locationId } },
        update: { onHand: (stock?.onHand ?? 0) + inPieces },
        create: {
          productId: line.productId,
          locationId: input.locationId,
          onHand: inPieces,
          reserved: 0,
        },
      })
      if (freeQty > 0) {
        await tx.opsStockMove.create({
          data: { productId: line.productId, locationId: input.locationId, qty: freeQty * packSize, reason: "FREE_GOODS" },
        })
      }
      await tx.opsStockMove.create({
        data: { productId: line.productId, locationId: input.locationId, qty: line.qty * packSize, reason: "PURCHASE" },
      })
      enriched.push({
        productId: line.productId,
        qty: line.qty,
        packSize,
        unitForeignMilli: line.unitForeignMilli,
        landedUnitMillimes: line.qty > 0 ? Math.round(landedMillimes / line.qty) : 0,
        freeQty,
        landedMillimes,
      })
    }
    const year = new Date().getFullYear()
    const landedMillimes = enriched.reduce((sum, line) => sum + line.landedMillimes, 0)
    const htMillimes = Math.max(0, Math.round(input.htMillimes ?? landedMillimes))
    // TVA : celle des lignes (taux par article), sinon le montant saisi (ex. TVA payée en douane).
    const lineVat = input.lines.reduce((sum, line, index) => sum + lineVatMillimes(preview.lines[index]?.goodsMillimes ?? 0, Math.max(0, line.vatBp ?? 0)), 0)
    // Bon de réception : la marchandise entre (stock, prix de revient), la dette et la TVA attendent la facture.
    const reception = input.docKind === "BR"
    if (reception && input.currency.toUpperCase() !== "TND") throw new Error("Un import se saisit en réception import, pas en bon de réception")
    const vatMillimes = reception ? 0 : Math.max(0, Math.round(input.vatMillimes ?? 0)) + lineVat
    const supplier = await tx.opsSupplier.findUnique({ where: { id: input.supplierId } })
    const dueDate = reception ? null : input.dueDate ?? new Date(Date.now() + (supplier?.paymentDays ?? 30) * 86_400_000)
    const local = input.currency.toUpperCase() === "TND"
    const purchase = await tx.opsPurchase.create({
      data: {
        number: nextInSeries(
          (await tx.opsPurchase.findFirst({ where: { number: { startsWith: `AC-${year}-` } }, orderBy: { number: "desc" }, select: { number: true } }))?.number,
          `AC-${year}-`,
        ),
        supplierId: input.supplierId,
        activity: input.activity,
        currency: input.currency,
        fxMillimesPerUnit: input.fxMillimesPerUnit,
        feesMillimes: input.feesMillimes,
        landedMillimes,
        htMillimes,
        vatMillimes,
        timbreMillimes: reception ? 0 : Math.max(0, Math.round(input.timbreMillimes ?? 0)),
        docKind: input.docKind || (vatMillimes > 0 ? "FACTURE" : "RECEPTION"),
        invoiceRef: input.invoiceRef || null,
        dueDate,
        category: input.category || (local ? "MARCHANDISE" : "IMPORT"),
        rasBp: reception ? 0 : input.rasBp ?? (local ? 150 : 0),
        note: input.note || null,
        status: reception ? "RECEIVED" : "OPEN",
        lines: {
          create: enriched.map((line) => ({
            productId: line.productId,
            qty: line.qty,
            packSize: line.packSize,
            unitForeignMilli: line.unitForeignMilli,
            vatBp: Math.max(0, input.lines.find((item) => item.productId === line.productId)?.vatBp ?? 0),
            landedUnitMillimes: line.landedUnitMillimes,
            freeQty: line.freeQty,
          })),
        },
      },
    })
    const ledgerRows = [
      {
        month: monthKey(),
        activity: input.activity,
        account: "607",
        label: "Achats et frais d'approche",
        debitMillimes: landedMillimes,
        creditMillimes: 0,
        ref: purchase.number,
      },
      {
        month: monthKey(),
        activity: input.activity,
        // Réception sans facture : « fournisseurs, factures non parvenues » (408), soldé à la facture.
        account: reception ? "408" : "401",
        label: reception ? "Fournisseur, facture non parvenue" : "Fournisseur",
        debitMillimes: 0,
        creditMillimes: landedMillimes + vatMillimes,
        ref: purchase.number,
      },
    ]
    if (vatMillimes > 0) {
      ledgerRows.splice(1, 0, {
        month: monthKey(),
        activity: input.activity,
        account: "4366",
        label: "TVA déductible",
        debitMillimes: vatMillimes,
        creditMillimes: 0,
        ref: purchase.number,
      })
    }
    await tx.opsLedgerLine.createMany({ data: ledgerRows })
    return purchase
  }))
}

export async function verifyPin(userId: string, pin: string) {
  const row = await prisma.opsPin.findUnique({ where: { userId } })
  if (!row) return { required: false, ok: true }
  const ok = await bcrypt.compare(pin, row.pinHash)
  return { required: true, ok }
}

export async function savePin(userId: string, pin: string) {
  if (!/^\d{4}$/.test(pin)) throw new Error("Le code doit comporter 4 chiffres")
  const pinHash = await bcrypt.hash(pin, 10)
  await prisma.opsPin.upsert({
    where: { userId },
    update: { pinHash },
    create: { userId, pinHash },
  })
}

export async function buildBonusForMonth(month: string) {
  const ctx = await getOpsContext()
  assertFlag(ctx.canHr || ctx.canValidateBonus)
  const settings = await getOpsSettings()
  const config = asBonus(settings.bonusConfig)
  const [year, mon] = month.split("-").map(Number)
  const from = new Date(year, mon - 1, 1)
  const to = new Date(year, mon, 1)
  const employees = await prisma.opsEmployee.findMany({ where: { active: true }, include: { team: true } })
  const docs = await prisma.opsDocument.findMany({
    where: { createdAt: { gte: from, lt: to }, status: { not: "CANCELLED" } },
    include: { lines: true },
  })
  for (const employee of employees) {
    if (!employee.userId) continue
    const slices: MarginSlice[] = []
    for (const doc of docs.filter((item) => item.sellerUserId === employee.userId)) {
      const ratio = doc.totalMillimes <= 0 ? 0 : Math.min(1, doc.paidMillimes / doc.totalMillimes)
      for (const line of doc.lines) {
        const ht = line.qty * line.unitHtMillimes
        const margin = ht - line.qty * line.costMillimes
        const marginBp = ht <= 0 ? 0 : Math.round((margin * 10_000) / ht)
        slices.push({ collectedMarginMillimes: Math.round(margin * ratio), marginBp })
      }
    }
    const previous = await prisma.opsBonusStatement.findUnique({
      where: { employeeId_month: { employeeId: employee.id, month: previousMonth(month) } },
    })
    const result = monthlyBonus(slices, config, previous?.carryPointsX10 ?? 0)
    let annual = 0
    if (month.endsWith("-12")) {
      const yearRows = await prisma.opsBonusStatement.findMany({
        where: { employeeId: employee.id, month: { startsWith: month.slice(0, 4) } },
      })
      const paid = yearRows.reduce((sum, row) => sum + row.amountMillimes, 0) + result.amountMillimes
      const points = yearRows.reduce((sum, row) => sum + Math.max(0, row.pointsX10), 0) + Math.max(0, result.pointsX10)
      annual = annualComplement(points, paid, config)
    }
    if (employee.team?.leadEmployeeId === employee.id) {
      const memberIds = employees.filter((item) => item.teamId === employee.teamId && item.userId).map((item) => item.userId)
      const collected = docs
        .filter((doc) => memberIds.includes(doc.sellerUserId))
        .reduce((sum, doc) => {
          const ratio = doc.totalMillimes <= 0 ? 0 : Math.min(1, doc.paidMillimes / doc.totalMillimes)
          const margin = doc.lines.reduce((acc, line) => acc + line.qty * (line.unitHtMillimes - line.costMillimes), 0)
          return sum + Math.round(margin * ratio)
        }, 0)
      const objective = await prisma.opsObjective.findFirst({
        where: { month, teamId: employee.teamId, metric: "MARGIN" },
      })
      const invoiced = docs
        .filter((doc) => memberIds.includes(doc.sellerUserId))
        .reduce((sum, doc) => sum + doc.totalMillimes, 0)
      const collectedCash = docs
        .filter((doc) => memberIds.includes(doc.sellerUserId))
        .reduce((sum, doc) => sum + doc.paidMillimes, 0)
      const collectionBp = invoiced <= 0 ? 10_000 : Math.round((collectedCash * 10_000) / invoiced)
      const extra = teamBonus(collected, objective?.targetMillimes ?? 0, collectionBp, config)
      result.amountMillimes = Math.min(config.monthlyCapMillimes, result.amountMillimes + extra)
    }
    await prisma.opsBonusStatement.upsert({
      where: { employeeId_month: { employeeId: employee.id, month } },
      update: {
        pointsX10: result.pointsX10,
        amountMillimes: result.amountMillimes,
        annualComplementMillimes: annual,
        carryPointsX10: result.nextCarryPointsX10,
      },
      create: {
        employeeId: employee.id,
        month,
        pointsX10: result.pointsX10,
        amountMillimes: result.amountMillimes,
        annualComplementMillimes: annual,
        carryPointsX10: result.nextCarryPointsX10,
      },
    })
  }
}

function previousMonth(month: string) {
  const [year, mon] = month.split("-").map(Number)
  const date = new Date(year, mon - 2, 1)
  return monthKey(date)
}

export async function validateBonus(id: string) {
  const ctx = await getOpsContext()
  assertFlag(ctx.canValidateBonus)
  await prisma.opsBonusStatement.update({
    where: { id },
    data: { status: "VALIDATED", validatedBy: ctx.userId },
  })
}

export async function generatePayslip(employeeId: string, month: string) {
  const ctx = await getOpsContext()
  assertFlag(ctx.canHr)
  const employee = await prisma.opsEmployee.findUnique({ where: { id: employeeId } })
  if (!employee) throw new Error("Salarié introuvable")
  if (employee.contract === "GERANT") throw new Error("Le gérant n'a pas de contrat de travail : pas de bulletin de paie")
  if (employee.contract === "EXTRA") throw new Error("Un extra est payé à la journée : utilisez « Payer » dans l'équipe")
  const bonus = await prisma.opsBonusStatement.findUnique({
    where: { employeeId_month: { employeeId, month } },
  })
  if (bonus && bonus.status !== "VALIDATED" && bonus.amountMillimes > 0) {
    throw new Error("La prime doit être validée avant la paie")
  }
  const settings = await getOpsSettings()
  const bonusAmount = (bonus?.amountMillimes ?? 0) + (bonus?.annualComplementMillimes ?? 0)
  const slip = draftPayslip(employee.baseMillimes, bonusAmount, asPayroll(settings.payrollConfig))
  return prisma.opsPayslip.upsert({
    where: { employeeId_month: { employeeId, month } },
    update: {
      grossMillimes: slip.grossMillimes,
      bonusMillimes: bonusAmount,
      cnssEmployeeMillimes: slip.cnssEmployeeMillimes,
      irppMillimes: slip.irppMillimes,
      netMillimes: slip.netMillimes,
      employerMillimes: slip.employerMillimes,
    },
    create: {
      employeeId,
      month,
      grossMillimes: slip.grossMillimes,
      bonusMillimes: bonusAmount,
      cnssEmployeeMillimes: slip.cnssEmployeeMillimes,
      irppMillimes: slip.irppMillimes,
      netMillimes: slip.netMillimes,
      employerMillimes: slip.employerMillimes,
    },
  })
}

export async function validatePayslip(id: string) {
  const ctx = await getOpsContext()
  assertFlag(ctx.canHr)
  const slip = await prisma.opsPayslip.findUnique({ where: { id } })
  if (!slip) throw new Error("Bulletin introuvable")
  const settings = await getOpsSettings()
  const payroll = asPayroll(settings.payrollConfig)
  const cnssBase =
    payroll.cnssCeilingMillimes == null
      ? slip.grossMillimes
      : Math.min(slip.grossMillimes, payroll.cnssCeilingMillimes)
  const journal = payslipJournal({
    grossMillimes: slip.grossMillimes,
    employerMillimes: slip.employerMillimes,
    cnssEmployeeMillimes: slip.cnssEmployeeMillimes,
    cnssEmployerMillimes: Math.round((cnssBase * payroll.cnssEmployerBp) / 10_000),
    irppMillimes: slip.irppMillimes,
    netMillimes: slip.netMillimes,
  })
  await prisma.$transaction([
    prisma.opsPayslip.update({ where: { id }, data: { status: "VALIDATED" } }),
    prisma.opsLedgerLine.createMany({
      data: journal.map((line) => ({
        month: slip.month,
        account: line.account,
        label: line.label,
        debitMillimes: line.debitMillimes,
        creditMillimes: line.creditMillimes,
        ref: `PAIE-${slip.month}`,
      })),
    }),
  ])
}
