"use server"

import { revalidatePath } from "next/cache"
import { canSeeLocation, customerScope } from "@/lib/ops/access"
import { assertCustomerAccess } from "@/lib/ops/guards"
import { nextAverageCost } from "@/lib/ops/stock"
import { isActivity } from "@/lib/ops/activities"
import { saveProductImage } from "@/lib/ops/product-images"
import { formText, savePartyPhotos } from "@/lib/ops/party-docs"
import { convertCountsToPieces, packagingFromForm } from "@/lib/ops/packaging-convert"
import { matchGovernorate } from "@/lib/ops/tunisia"
import { cookies } from "next/headers"
import { prisma } from "@/lib/prisma"
import { getOpsContext } from "@/lib/ops/context"
import { OPS_ROLE_TEMPLATES } from "@/lib/ops/permissions"
import {
  addPayment,
  buildBonusForMonth,
  createPurchase,
  createSale,
  generatePayslip,
  getOpsSettings,
  monthKey,
  moveStock,
  reserveForWeb,
  savePin,
  validateBonus,
  validatePayslip,
  verifyPin,
  type SalePayload,
} from "@/lib/ops/service"
import type { OpsActivity, OpsContract, OpsDocKind, OpsObjectiveMetric, OpsPayMethod } from "@prisma/client"

/** Gérant : un seul champ « Nom et prénom » (gardé dans lastName ; firstName n'est plus utilisé). */
function managerFields(formData: FormData) {
  if (formData.has("managerName")) return { firstName: null, lastName: formText(formData, "managerName", 120) }
  return { firstName: formText(formData, "firstName"), lastName: formText(formData, "lastName") }
}

/** Identité et lieu d'un client ou d'un fournisseur (champs communs des formulaires). */
function identityFields(formData: FormData) {
  const governorate = matchGovernorate(formText(formData, "governorate"))
  return {
    ...managerFields(formData),
    cin: formText(formData, "cin", 20),
    rne: formText(formData, "rne", 40),
    governorate,
    delegation: formText(formData, "delegation"),
  }
}

function supplierIdentity(formData: FormData) {
  const lat = Number(formData.get("lat"))
  const lng = Number(formData.get("lng"))
  const regime = String(formData.get("taxRegime") || "")
  const rib = (formText(formData, "rib", 40) || "").replace(/\D/g, "")
  if (rib && rib.length !== 20) throw new Error("Le RIB tunisien compte 20 chiffres")
  const iban = (formText(formData, "iban", 40) || "").replace(/\s/g, "").toUpperCase()
  return {
    bankName: formText(formData, "bankName", 80),
    bankBranch: formText(formData, "bankBranch", 80),
    rib: rib || null,
    iban: iban || (rib ? `TN59${rib}` : null),
    swift: (formText(formData, "swift", 11) || "").toUpperCase() || null,
    withholdingCode: formText(formData, "withholdingCode", 40),
    ...(["REEL", "FORFAITAIRE", "EXONERE", "ETRANGER"].includes(regime) ? { taxRegime: regime } : {}),
    contactName: formText(formData, "contactName"),
    cin: formText(formData, "cin", 20),
    rne: formText(formData, "rne", 40),
    governorate: matchGovernorate(formText(formData, "governorate")),
    delegation: formText(formData, "delegation"),
    lat: formData.get("lat") && Number.isFinite(lat) ? lat : null,
    lng: formData.get("lng") && Number.isFinite(lng) ? lng : null,
  }
}

function fail(error: unknown) {
  // Doublon en base (e-mail, code, n°…) : message lisible au lieu de l'erreur technique.
  const code = (error as { code?: string } | null)?.code
  if (code === "P2002") {
    const target = String((error as { meta?: { target?: unknown } }).meta?.target ?? (error instanceof Error ? error.message : ""))
    const what = /email/i.test(target) ? "Cette adresse e-mail est déjà utilisée par un autre compte" : /sku|code|barcode/i.test(target) ? "Ce code est déjà utilisé par un autre article" : /number/i.test(target) ? "Ce numéro existe déjà : réessayez" : "Cette valeur existe déjà"
    return { ok: false as const, error: what }
  }
  return { ok: false as const, error: error instanceof Error ? error.message : "Opération impossible" }
}

export async function sellAction(payload: SalePayload) {
  try {
    const doc = await createSale(payload)
    revalidatePath("/ops")
    revalidatePath("/ops/ventes")
    revalidatePath("/ops/caisse")
    revalidatePath("/ops/terrain")
    return { ok: true as const, id: doc.id, number: doc.number }
  } catch (error) {
    return fail(error)
  }
}

export async function invoiceFromDeliveryAction(formData: FormData) {
  try {
    const { invoiceFromDelivery } = await import("@/lib/ops/service")
    const doc = await invoiceFromDelivery(String(formData.get("documentId") || formData.get("id")))
    revalidatePath("/ops/ventes")
    revalidatePath("/ops/fiscal")
    return { ok: true as const, id: doc.id, number: doc.number }
  } catch (error) {
    return fail(error)
  }
}

/** Plusieurs BL cochés : une facture par client. */
export async function invoiceDeliveriesAction(formData: FormData) {
  try {
    const { invoiceDeliveries } = await import("@/lib/ops/service")
    const invoices = await invoiceDeliveries(formData.getAll("blId").map(String).filter(Boolean))
    revalidatePath("/ops/ventes")
    revalidatePath("/ops/fiscal")
    revalidatePath("/ops/echeances")
    return { ok: true as const, numbers: invoices.map((invoice) => invoice.number) }
  } catch (error) {
    return fail(error)
  }
}

export async function paymentAction(formData: FormData) {
  try {
    await addPayment(String(formData.get("documentId")), {
      method: String(formData.get("method")) as OpsPayMethod,
      amountMillimes: Math.round(Number(formData.get("amount")) * 1000),
      dueDate: String(formData.get("dueDate") || "") || null,
      reference: String(formData.get("reference") || ""),
    })
    revalidatePath("/ops")
    revalidatePath("/ops/echeances")
    revalidatePath("/ops/ventes")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function transferAction(formData: FormData) {
  try {
    await moveStock({
      productId: String(formData.get("productId")),
      fromId: String(formData.get("fromId")),
      toId: String(formData.get("toId")),
      qty: Number(formData.get("qty")),
      back: formData.get("back") === "1",
    })
    revalidatePath("/ops/stock")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function customerAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    const created = await prisma.opsCustomer.create({
      data: {
        ...identityFields(formData),
        nickname: formText(formData, "nickname"),
        withholdingApplies: ctx.canCustomerCredit ? formData.get("withholdingApplies") === "1" : false,
        profileStatus: formData.get("profileStatus") === "A_COMPLETER" ? "A_COMPLETER" : "COMPLET",
        name: String(formData.get("name") || "").trim(),
        phone: String(formData.get("phone") || "") || null,
        city: String(formData.get("city") || "") || null,
        category: String(formData.get("category") || "DETAILLANT"),
        taxId: String(formData.get("taxId") || "") || null,
        address: String(formData.get("address") || "") || null,
        zoneId: String(formData.get("zoneId") || "") || null,
        lat: formData.get("lat") ? Number(formData.get("lat")) : null,
        lng: formData.get("lng") ? Number(formData.get("lng")) : null,
        sellerUserId: ctx.seeAllClients ? String(formData.get("sellerUserId") || "") || ctx.userId : ctx.userId,
        // Point sensible : plafond et délai de crédit seulement avec le droit dédié.
        ...(ctx.canCustomerCredit
          ? { creditLimitMillimes: Math.round(Number(formData.get("creditLimit") || 0) * 1000), paymentDays: Number(formData.get("paymentDays") || 7), ...saleStatusFields(formData) }
          : {}),
        visitEveryDays: Math.max(1, Number(formData.get("visitEveryDays") || 7)),
        rating: Math.min(5, Math.max(1, Number(formData.get("rating") || 3))),
        openedByUserId: ctx.userId,
        openedAt: new Date(),
      },
    })
    await savePartyPhotos(formData, { customerId: created.id }, ctx.userId)
    revalidatePath("/ops/clients")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function purchaseAction(formData: FormData) {
  try {
    const { buildSchedule, readScheduleForm } = await import("@/lib/ops/purchase-dues")
    const schedule = readScheduleForm(formData)
    // Vérifie l'échéancier avant de créer la facture (100 % exigés).
    if (schedule.length) buildSchedule(1_000, schedule)
    const singleDue = String(formData.get("dueDate") || "")
    // Fournisseur au forfait, exonéré ou étranger : pas de TVA sur les lignes.
    const supplierRegime = (await prisma.opsSupplier.findUnique({ where: { id: String(formData.get("supplierId")) }, select: { taxRegime: true } }))?.taxRegime ?? "REEL"
    const noVat = supplierRegime !== "REEL"
    const purchase = await createPurchase({
      supplierId: String(formData.get("supplierId")),
      activity: String(formData.get("activity") || "GROS") as OpsActivity,
      currency: String(formData.get("currency") || "TND"),
      fxMillimesPerUnit: Math.round(Number(formData.get("fx") || 1) * 1000),
      feesMillimes: Math.round(Number(formData.get("fees") || 0) * 1000),
      locationId: String(formData.get("locationId")),
      htMillimes: formData.get("ht") ? Math.round(Number(formData.get("ht")) * 1000) : undefined,
      // TVA payée en douane (import) ; la TVA des factures locales vient des lignes.
      vatMillimes: formData.get("vat") ? Math.round(Number(String(formData.get("vat")).replace(",", ".")) * 1000) : 0,
      timbreMillimes: formData.get("timbre") === "1" ? 1000 : 0,
      docKind: String(formData.get("docKind") || "") || undefined,
      invoiceRef: String(formData.get("invoiceRef") || "") || null,
      category: String(formData.get("category") || "MARCHANDISE"),
      rasBp: 0,
      note: String(formData.get("note") || "") || null,
      dueDate: schedule.length ? schedule.slice().sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())[0].dueDate : singleDue ? new Date(`${singleDue}T12:00:00Z`) : null,
      lines: ["", ...Array.from({ length: 29 }, (_, index) => String(index + 2))].flatMap((slot) => {
        const productId = String(formData.get(`productId${slot}`) || "")
        // Quantité entière (cartons ou pièces selon la ligne) ; « 12,0 » lu sur une facture devient 12.
        const qty = Math.round(Number(String(formData.get(`qty${slot}`) || 0).replace(",", ".")))
        const unit = Number(String(formData.get(`unit${slot}`) || 0).replace(",", "."))
        const vatBp = noVat ? 0 : Math.max(0, Math.min(10_000, Number(formData.get(`vatBp${slot}`) || 0)))
        if (!productId || qty <= 0) return []
        return [{ productId, qty, unitForeignMilli: Math.round(unit * 1000), vatBp, unit: formData.get(`pack${slot}`) === "UNIT" ? ("UNIT" as const) : ("CARTON" as const) }]
      }),
    })
    const ctx = await getOpsContext()
    // Retenue à la source : nature choisie sur la pièce, sinon celle du fournisseur ; appliquée si la facture atteint le seuil.
    {
      const { loadWithholdingRules, findRule } = await import("@/lib/ops/withholding-store")
      const { withholdingApplies } = await import("@/lib/ops/withholding")
      const { purchaseDebt } = await import("@/lib/ops/ras")
      const supplier = await prisma.opsSupplier.findUnique({ where: { id: purchase.supplierId }, select: { withholdingCode: true } })
      const rules = await loadWithholdingRules()
      const chosen = String(formData.get("rasCode") || "") || supplier?.withholdingCode || "MARCHANDISES"
      const rule = findRule(rules, chosen, "ACHAT")
      const foreign = String(formData.get("currency") || "TND") !== "TND"
      // Bon de réception : la retenue se décide sur la facture qui le reprendra.
      const applies = Boolean(rule) && !foreign && purchase.docKind !== "BR" && withholdingApplies(rule!, purchaseDebt(purchase))
      await prisma.opsPurchase.update({
        where: { id: purchase.id },
        data: { rasCode: rule?.code ?? chosen, rasBase: rule?.base ?? "TTC", rasBp: applies ? rule!.rateBp : 0 },
      })
    }
    // Apprentissage : « code (ou libellé) chez ce fournisseur → notre article », pour reconnaître la prochaine facture.
    {
      const slots = ["", ...Array.from({ length: 29 }, (_, index) => String(index + 2))]
      for (const slot of slots) {
        const productId = String(formData.get(`productId${slot}`) || "")
        const supplierKey = String(formData.get(`skey${slot}`) || "").slice(0, 191)
        if (!productId || !supplierKey) continue
        const data = {
          productId,
          supplierRef: String(formData.get(`sref${slot}`) || "").slice(0, 191) || null,
          supplierLabel: String(formData.get(`slabel${slot}`) || "").slice(0, 191) || null,
          lastUnitMillimes: Math.round(Number(String(formData.get(`unit${slot}`) || 0).replace(",", ".")) * 1000) || 0,
          lastPackSize: formData.get(`pack${slot}`) === "UNIT" ? 1 : 0,
        }
        await prisma.opsSupplierProduct
          .upsert({ where: { supplierId_supplierKey: { supplierId: purchase.supplierId, supplierKey } }, update: data, create: { supplierId: purchase.supplierId, supplierKey, ...data } })
          .catch(() => undefined)
      }
    }
    // Facture fournisseur photographiée ou importée : gardée avec l'achat.
    {
      const file = formData.get("invoiceFile")
      if (file instanceof File && file.size > 0) {
        const { savePurchaseFile } = await import("@/lib/ops/purchase-file")
        await savePurchaseFile(purchase.id, file)
      }
    }
    const { syncFreeFromPurchase } = await import("@/lib/ops/free-goods")
    await syncFreeFromPurchase(purchase.id, ctx.userId)
    if (schedule.length) {
      const { purchaseDebt } = await import("@/lib/ops/ras")
      const rows = buildSchedule(purchaseDebt(purchase), schedule)
      await prisma.opsPurchaseDue.createMany({ data: rows.map((row) => ({ purchaseId: purchase.id, ...row })) })
    }
    revalidatePath("/ops/achats")
    revalidatePath("/ops/echeances")
    revalidatePath("/ops/stock")
    revalidatePath("/ops/fiscal")
    return { ok: true as const, number: purchase.number }
  } catch (error) {
    return fail(error)
  }
}

export async function dealAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canPurchases) throw new Error("Droit insuffisant")
    await prisma.opsSupplierDeal.create({
      data: {
        supplierId: String(formData.get("supplierId")),
        productId: String(formData.get("productId") || "") || null,
        label: String(formData.get("label") || "Accord volume"),
        tiers: [
          {
            minQty: Number(formData.get("minQty")),
            freeQty: Number(formData.get("freeQty") || 0),
            rebateBp: Math.round(Number(formData.get("rebate") || 0) * 100),
          },
        ],
      },
    })
    revalidatePath("/ops/achats")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function supplierAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    // Les commerciaux peuvent ajouter un fournisseur repéré ; les achats vérifient ensuite le dossier.
    if (!ctx.canPurchases && !ctx.canSell) throw new Error("Droit insuffisant")
    const status = formData.get("profileStatus")
    const created = await prisma.opsSupplier.create({
      data: {
        ...supplierIdentity(formData),
        createdByUserId: ctx.userId,
        profileStatus: ctx.canPurchases && status === "COMPLET" ? "COMPLET" : "A_COMPLETER",
        name: String(formData.get("name")),
        currency: String(formData.get("currency") || "TND"),
        taxId: String(formData.get("taxId") || "") || null,
        phone: String(formData.get("phone") || "") || null,
        city: String(formData.get("city") || "") || null,
        address: String(formData.get("address") || "") || null,
        paymentDays: Number(formData.get("paymentDays") || 30),
        category: String(formData.get("category") || "MARCHANDISE"),
        rating: Math.min(5, Math.max(1, Number(formData.get("rating") || 3))),
      },
    })
    await savePartyPhotos(formData, { supplierId: created.id }, ctx.userId)
    revalidatePath("/ops/achats")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function vehicleSaleAction(formData: FormData) {
  try {
    const doc = await createSale({
      kind: "INVOICE",
      activity: "VOITURES",
      customerId: String(formData.get("customerId") || "") || null,
      lines: [
        {
          vehicleId: String(formData.get("vehicleId")),
          qty: 1,
          unitHtMillimes: Math.round(Number(formData.get("price")) * 1000),
        },
      ],
      payments: [{ method: "CASH", amountMillimes: Math.round(Number(formData.get("paid") || 0) * 1000) }],
    })
    revalidatePath("/ops/voitures")
    return { ok: true as const, number: doc.number }
  } catch (error) {
    return fail(error)
  }
}

export async function vehicleAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canStock && !ctx.canSell) throw new Error("Droit insuffisant")
    const vehicle = await prisma.opsVehicle.create({
      data: {
        vin: String(formData.get("vin")).trim(),
        label: String(formData.get("label")).trim(),
        purchaseMillimes: Math.round(Number(formData.get("purchase")) * 1000),
      },
    })
    const charge = Number(formData.get("charge") || 0)
    if (charge > 0) {
      await prisma.opsVehicleCharge.create({
        data: {
          vehicleId: vehicle.id,
          label: String(formData.get("chargeLabel") || "Frais"),
          amountMillimes: Math.round(charge * 1000),
        },
      })
    }
    revalidatePath("/ops/voitures")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function chargeAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canStock && !ctx.canSell) throw new Error("Droit insuffisant")
    await prisma.opsVehicleCharge.create({
      data: {
        vehicleId: String(formData.get("vehicleId")),
        label: String(formData.get("label")),
        amountMillimes: Math.round(Number(formData.get("amount")) * 1000),
      },
    })
    revalidatePath("/ops/voitures")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function webReserveAction(formData: FormData) {
  try {
    await reserveForWeb(String(formData.get("productId")), Number(formData.get("qty")), String(formData.get("ref") || "web"))
    revalidatePath("/ops/detail")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function tourAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSell) throw new Error("Droit insuffisant")
    const date = new Date(String(formData.get("date")))
    const customerId = String(formData.get("customerId") || "") || null
    const customer = customerId
      ? await prisma.opsCustomer.findUnique({ where: { id: customerId } })
      : null
    if (Number.isNaN(date.getTime())) throw new Error("Date invalide")
    const { vansFor } = await import("@/lib/ops/vans")
    const van = (await vansFor(ctx)).find((row) => row.id === String(formData.get("locationId")))
    if (!van) throw new Error("Choisissez une de vos voitures")
    const tour = await prisma.opsTour.create({
      data: {
        name: String(formData.get("name") || `Tournée ${date.toLocaleDateString("fr-TN")}`),
        sellerUserId: ctx.userId,
        locationId: van.id,
        date,
        status: "PLANNED",
        stops: {
          create: [
            {
              label: customer?.name || String(formData.get("stopLabel") || "Arrêt"),
              lat: customer?.lat ?? Number(formData.get("lat") || 34.425),
              lng: customer?.lng ?? Number(formData.get("lng") || 8.784),
              customerId,
              sort: 0,
              status: "PLANNED",
            },
          ],
        },
      },
    })
    revalidatePath("/ops/tournees")
    return { ok: true as const, id: tour.id }
  } catch (error) {
    return fail(error)
  }
}

export async function startTodayTourAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSell) throw new Error("Droit insuffisant")
    const { vansFor, currentVan } = await import("@/lib/ops/vans")
    const { checkOdometer, readKm } = await import("@/lib/ops/tour-day")
    const { tnDayRange } = await import("@/lib/ops/live")
    // Seulement une voiture permise au vendeur (la sienne ou une attribuée) : jamais celle d'un autre.
    const vans = await vansFor(ctx)
    const asked = String(formData.get("locationId") || "")
    const van = vans.find((row) => row.id === asked) ?? (await currentVan(ctx)).van
    if (!van) throw new Error("Aucune voiture ne vous est attribuée : demandez au responsable (Utilisateurs → Voitures)")
    const startKm = readKm(formData.get("startKm"))
    const odometerError = checkOdometer(startKm, ctx.role === "ADMIN" ? null : van.odometerKm, "compteur de départ")
    if (odometerError) throw new Error(odometerError)
    const today = tnDayRange()
    const noon = new Date(today.from.getTime() + 12 * 3_600_000)

    const todays = await prisma.opsTour.findMany({
      where: { sellerUserId: ctx.userId, date: { gte: today.from, lt: today.to }, status: { not: "CANCELLED" } },
      orderBy: { createdAt: "desc" },
      include: { stops: true },
    })
    const running = todays.find((row) => row.status === "IN_PROGRESS" && row.startedAt)
    if (running) return { ok: true as const, id: running.id }
    // Tournée du jour déjà terminée : on ouvre une nouvelle séance (après-midi, deuxième sortie).
    let tour = todays.find((row) => row.status === "PLANNED" || (row.status === "IN_PROGRESS" && !row.startedAt)) ?? null
    const session = todays.length + (tour ? 0 : 1)

    // Stock de la voiture encore au nom d'un autre vendeur : il le reprend tel quel (case à cocher), sinon relève au magasin.
    {
      const { takeOverVan } = await import("@/lib/ops/field")
      const open = await prisma.opsSortie.findFirst({ where: { vanId: van.id, status: "ISSUED" }, orderBy: { createdAt: "desc" }, select: { sellerUserId: true, number: true } })
      if (open && open.sellerUserId !== ctx.userId) {
        if (formData.get("takeStock") !== "1") {
          const owner = await prisma.user.findUnique({ where: { id: open.sellerUserId }, select: { name: true, email: true } })
          throw new Error(`${van.name} contient encore le stock de ${owner?.name || owner?.email || "un autre vendeur"} (bon ${open.number}) : cochez « Je reprends le stock de la voiture » ou faites la relève avec le magasin.`)
        }
        await takeOverVan({ vanId: van.id, counted: {} }, { asIs: true })
      } else if (!open && (await prisma.opsStock.count({ where: { locationId: van.id, onHand: { gt: 0 } } })) > 0) {
        // Stock resté dans la voiture sans bon ouvert : un bon de départ à son nom, pour l'arrêté du soir.
        await takeOverVan({ vanId: van.id, counted: {} }, { asIs: true })
      }
    }

    if (!tour && session > 1) {
      // Clients pas encore vus dans les séances précédentes : repris dans la nouvelle.
      const seen = new Set(todays.flatMap((row) => row.stops.filter((stop) => stop.status !== "PLANNED").map((stop) => stop.customerId)))
      const left = new Map<string, (typeof todays)[number]["stops"][number]>()
      for (const stop of todays.flatMap((row) => row.stops)) {
        if (stop.status === "PLANNED" && stop.customerId && !seen.has(stop.customerId) && !left.has(stop.customerId)) left.set(stop.customerId, stop)
      }
      tour = await prisma.opsTour.create({
        data: {
          name: `Tournée du ${noon.toLocaleDateString("fr-FR", { timeZone: "Africa/Tunis" })} · séance ${session}`,
          sellerUserId: ctx.userId,
          locationId: van.id,
          date: noon,
          status: "IN_PROGRESS",
          startedAt: new Date(),
          stops: {
            create: [...left.values()].map((stop, index) => ({
              label: stop.label,
              customerId: stop.customerId,
              lat: stop.lat,
              lng: stop.lng,
              sort: index,
              status: "PLANNED",
              note: stop.note,
            })),
          },
        },
        include: { stops: true },
      })
    } else if (!tour) {
      // Préremplir avec clients dus (fréquence)
      const customers = await prisma.opsCustomer.findMany({
        where: {
          active: true,
          ...customerScope(ctx),
        },
        take: 40,
      })
      const rules = await prisma.opsVisitRule.findMany({
        where: { active: true, customerId: { in: customers.map((customer) => customer.id) } },
        include: { product: true },
      })
      const { ruleIsDue } = await import("@/lib/ops/visits")
      const due = customers
        .filter((customer) => {
          const own = rules.filter((rule) => rule.customerId === customer.id)
          if (own.length) return own.some((rule) => ruleIsDue(rule, customer.lastVisitAt))
          if (!customer.lastVisitAt) return true
          const days = Math.floor((Date.now() - customer.lastVisitAt.getTime()) / 86_400_000)
          return days >= (customer.visitEveryDays || 7)
        })
        .slice(0, 12)

      tour = await prisma.opsTour.create({
        data: {
          name: `Tournée du ${noon.toLocaleDateString("fr-FR", { timeZone: "Africa/Tunis" })}`,
          sellerUserId: ctx.userId,
          locationId: van.id,
          date: noon,
          status: "IN_PROGRESS",
          startedAt: new Date(),
          stops: {
            create: due.map((customer, index) => {
              const asked = rules
                .filter((rule) => rule.customerId === customer.id && rule.product)
                .map((rule) => rule.product?.name)
                .filter(Boolean)
                .join(", ")
              return {
                label: customer.name,
                customerId: customer.id,
                lat: customer.lat ?? 36.8065,
                lng: customer.lng ?? 10.1815,
                sort: index,
                status: "PLANNED",
                note: asked ? `Demandé : ${asked}` : null,
              }
            }),
          },
        },
        include: { stops: true },
      })
    } else {
      await prisma.opsTour.update({
        where: { id: tour.id },
        data: { status: "IN_PROGRESS", startedAt: new Date(), ...(tour.startStock ? {} : { locationId: van.id }) },
      })
    }
    await prisma.opsDayVan.upsert({ where: { userId: ctx.userId }, update: { locationId: van.id }, create: { userId: ctx.userId, locationId: van.id } }).catch(() => undefined)
    // Compteur de départ et photo du stock de la voiture (bon de stock initial).
    const current = await prisma.opsTour.findUnique({ where: { id: tour.id }, select: { startKm: true, startStock: true, locationId: true } })
    if (current && (current.startKm == null || !current.startStock)) {
      const stock = await prisma.opsStock.findMany({
        where: { locationId: current.locationId, onHand: { gt: 0 } },
        include: { product: { select: { sku: true, name: true, sellMillimes: true, vatBp: true, unitsPerCarton: true } } },
        orderBy: { product: { name: "asc" } },
      })
      await prisma.opsTour.update({
        where: { id: tour.id },
        data: {
          ...(current.startKm == null ? { startKm } : {}),
          ...(!current.startStock
            ? {
                startStock: {
                  at: new Date().toISOString(),
                  lines: stock.map((row) => ({
                    productId: row.productId,
                    sku: row.product.sku,
                    name: row.product.name,
                    qty: row.onHand,
                    sellMillimes: row.product.sellMillimes,
                    vatBp: row.product.vatBp,
                    unitsPerCarton: row.product.unitsPerCarton,
                  })),
                },
              }
            : {}),
        },
      })
      await prisma.opsLocation.update({ where: { id: current.locationId }, data: { odometerKm: startKm } })
    }
    revalidatePath("/ops/tournees")
    revalidatePath("/ops/terrain")
    revalidatePath("/ops/jour")
    return { ok: true as const, id: tour.id }
  } catch (error) {
    return fail(error)
  }
}

export async function completeTourAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSell) throw new Error("Droit insuffisant")
    const { checkOdometer, readKm } = await import("@/lib/ops/tour-day")
    const tourId = String(formData.get("tourId"))
    const tour = await prisma.opsTour.findUnique({ where: { id: tourId }, include: { location: { select: { odometerKm: true } } } })
    if (!tour) throw new Error("Tournée introuvable")
    if (tour.sellerUserId !== ctx.userId && ctx.role !== "ADMIN") throw new Error("Droit insuffisant")
    if (tour.status === "DONE") throw new Error("Tournée déjà terminée")
    const endKm = readKm(formData.get("endKm"))
    const odometerError = checkOdometer(endKm, tour.startKm ?? tour.location.odometerKm, "compteur de retour")
    if (odometerError) throw new Error(odometerError)
    await prisma.opsTour.update({
      where: { id: tourId },
      data: { status: "DONE", endedAt: new Date(), endKm, ...(tour.startedAt ? {} : { startedAt: new Date() }) },
    })
    await prisma.opsLocation.update({ where: { id: tour.locationId }, data: { odometerKm: endKm } })
    revalidatePath("/ops/tournees")
    revalidatePath("/ops/terrain")
    revalidatePath("/ops/jour")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Correction des compteurs d'une tournée par la direction : motif obligatoire, gardé au journal. */
export async function correctTourKmAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (ctx.role !== "ADMIN" && !ctx.canObjectives && !ctx.canFinance) throw new Error("Correction réservée à la direction")
    const { readKm } = await import("@/lib/ops/tour-day")
    const tour = await prisma.opsTour.findUnique({ where: { id: String(formData.get("tourId")) } })
    if (!tour) throw new Error("Tournée introuvable")
    const startKm = readKm(formData.get("startKm"))
    const endKm = readKm(formData.get("endKm"))
    const reason = String(formData.get("reason") || "").trim().slice(0, 300)
    if (!reason) throw new Error("Indiquez le motif de la correction")
    if (startKm === null || Number.isNaN(startKm) || startKm < 0) throw new Error("Compteur de départ invalide")
    if (endKm !== null && (Number.isNaN(endKm) || endKm < startKm)) throw new Error("Le compteur de retour doit être au moins égal au départ")
    if (endKm !== null && endKm - startKm > 2000) throw new Error("Plus de 2 000 km dans la tournée : vérifiez")
    await prisma.opsTour.update({ where: { id: tour.id }, data: { startKm, endKm } })
    // Dernière tournée de la voiture : son compteur suit la correction.
    const latest = await prisma.opsTour.findFirst({ where: { locationId: tour.locationId, startedAt: { not: null } }, orderBy: { startedAt: "desc" }, select: { id: true } })
    if (latest?.id === tour.id) await prisma.opsLocation.update({ where: { id: tour.locationId }, data: { odometerKm: endKm ?? startKm } })
    const { audit } = await import("@/lib/ops/grants")
    await audit(ctx.userId, "TOURNEE_KM_CORRIGE", tour.id, { avant: { depart: tour.startKm, retour: tour.endKm }, apres: { depart: startKm, retour: endKm }, motif: reason })
    revalidatePath("/ops/tournees")
    revalidatePath("/ops/jour")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Tournée close par erreur : le vendeur la rouvre le jour même (le compteur de retour sera relevé à nouveau). */
export async function reopenTourAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSell) throw new Error("Droit insuffisant")
    const { tnDayRange } = await import("@/lib/ops/live")
    const tour = await prisma.opsTour.findUnique({ where: { id: String(formData.get("tourId")) } })
    if (!tour) throw new Error("Tournée introuvable")
    if (tour.sellerUserId !== ctx.userId && ctx.role !== "ADMIN") throw new Error("Droit insuffisant")
    const today = tnDayRange()
    if (tour.status !== "DONE" || tour.date < today.from || tour.date >= today.to) throw new Error("Seule la tournée terminée aujourd'hui peut être reprise")
    const newer = await prisma.opsTour.count({ where: { sellerUserId: tour.sellerUserId, date: { gte: today.from, lt: today.to }, status: { not: "CANCELLED" }, createdAt: { gt: tour.createdAt } } })
    if (newer) throw new Error("Une tournée plus récente existe aujourd'hui : reprenez plutôt celle-là")
    await prisma.opsTour.update({ where: { id: tour.id }, data: { status: "IN_PROGRESS", endedAt: null, endKm: null } })
    revalidatePath("/ops/tournees")
    revalidatePath("/ops/terrain")
    revalidatePath("/ops/jour")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function checkInStopAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSell) throw new Error("Droit insuffisant")
    const stopId = String(formData.get("stopId"))
    const outcome = String(formData.get("outcome") || "NOSALE") as
      | "SALE"
      | "ORDER"
      | "NOSALE"
      | "SKIPPED"
      | "CLOSED"
      | "COLLECTION"
    const note = String(formData.get("note") || "") || null
    const lat = formData.get("lat") ? Number(formData.get("lat")) : null
    const lng = formData.get("lng") ? Number(formData.get("lng")) : null

    const stop = await prisma.opsTourStop.update({
      where: { id: stopId },
      data: {
        status: outcome === "SKIPPED" ? "SKIPPED" : "VISITED",
        visitedAt: new Date(),
        outcome,
        note,
        checkInLat: lat,
        checkInLng: lng,
      },
      include: { tour: true },
    })
    if (stop.customerId && outcome !== "SKIPPED") {
      await prisma.opsCustomer.update({
        where: { id: stop.customerId },
        data: { lastVisitAt: new Date() },
      })
    }
    revalidatePath("/ops/tournees")
    revalidatePath("/ops/clients")
    revalidatePath("/ops/carte")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function addStopToTourAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSell) throw new Error("Droit insuffisant")
    const tourId = String(formData.get("tourId"))
    const customerId = String(formData.get("customerId") || "") || null
    const customer = customerId
      ? await prisma.opsCustomer.findUnique({ where: { id: customerId } })
      : null
    const count = await prisma.opsTourStop.count({ where: { tourId } })
    await prisma.opsTourStop.create({
      data: {
        tourId,
        customerId,
        label: customer?.name || String(formData.get("label") || "Arrêt"),
        lat: customer?.lat ?? Number(formData.get("lat") || 34.425),
        lng: customer?.lng ?? Number(formData.get("lng") || 8.784),
        sort: count,
        status: "PLANNED",
      },
    })
    revalidatePath("/ops/tournees")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function quickOpenPointAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSell) throw new Error("Droit insuffisant")
    const name = String(formData.get("name") || "").trim()
    if (!name) throw new Error("Nom du point obligatoire")
    const lat = formData.get("lat") ? Number(formData.get("lat")) : null
    const lng = formData.get("lng") ? Number(formData.get("lng")) : null
    const tourId = String(formData.get("tourId") || "") || null
    const customer = await prisma.opsCustomer.create({
      data: {
        name,
        phone: String(formData.get("phone") || "") || null,
        city: String(formData.get("city") || "") || null,
        category: String(formData.get("category") || "DETAILLANT"),
        zoneId: String(formData.get("zoneId") || "") || null,
        visitEveryDays: Number(formData.get("visitEveryDays") || 7),
        lat,
        lng,
        sellerUserId: ctx.userId,
        openedByUserId: ctx.userId,
        openedAt: new Date(),
        lastVisitAt: new Date(),
      },
    })
    if (tourId) {
      const count = await prisma.opsTourStop.count({ where: { tourId } })
      await prisma.opsTourStop.create({
        data: {
          tourId,
          customerId: customer.id,
          label: customer.name,
          lat: customer.lat ?? 34.425,
          lng: customer.lng ?? 8.784,
          sort: count,
          status: "VISITED",
          visitedAt: new Date(),
          outcome: "NOSALE",
          note: "Nouveau point ouvert",
        },
      })
    }
    revalidatePath("/ops/tournees")
    revalidatePath("/ops/clients")
    revalidatePath("/ops/carte")
    return { ok: true as const, id: customer.id }
  } catch (error) {
    return fail(error)
  }
}

export async function updateVisitFrequencyAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSell && !ctx.canObjectives) throw new Error("Droit insuffisant")
    await assertCustomerAccess(ctx, String(formData.get("id")))
    await prisma.opsCustomer.update({
      where: { id: String(formData.get("id")) },
      data: { visitEveryDays: Math.max(1, Number(formData.get("visitEveryDays") || 7)) },
    })
    revalidatePath("/ops/tournees")
    revalidatePath("/ops/clients")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function saveSellerProfileAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSettings && !ctx.canUsers) throw new Error("Droit insuffisant")
    const userId = String(formData.get("userId"))
    await prisma.opsSellerProfile.upsert({
      where: { userId },
      update: {
        kind: String(formData.get("kind") || "AMBULANT") as "AMBULANT" | "SHOWROOM" | "SUPERVISEUR" | "AUTRE",
        label: String(formData.get("label") || "") || null,
      },
      create: {
        userId,
        kind: String(formData.get("kind") || "AMBULANT") as "AMBULANT" | "SHOWROOM" | "SUPERVISEUR" | "AUTRE",
        label: String(formData.get("label") || "") || null,
      },
    })
    revalidatePath("/ops/tournees")
    revalidatePath("/ops/utilisateurs")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function grantFreeToCustomerAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSell && !ctx.canStock) throw new Error("Droit insuffisant")
    const productId = String(formData.get("productId"))
    const customerId = String(formData.get("customerId"))
    await assertCustomerAccess(ctx, customerId)
    const qty = Math.max(1, Math.round(Number(formData.get("qty") || 1)))
    const locationId = String(formData.get("locationId"))
    if (!canSeeLocation(ctx, locationId)) throw new Error("Emplacement non autorisé")
    const note = String(formData.get("note") || "Gratuité détaillant") || null

    const { freeGoodsBalances } = await import("@/lib/ops/free-goods")
    const balances = await freeGoodsBalances()
    const bal = balances.find((row) => row.productId === productId)
    if (!bal || bal.available < qty) throw new Error("Stock de gratuités insuffisant")

    await prisma.$transaction(async (tx) => {
      const stock = await tx.opsStock.findUnique({
        where: { productId_locationId: { productId, locationId } },
      })
      if (!stock || stock.onHand < qty) throw new Error("Stock physique insuffisant sur l'emplacement")
      await tx.opsStock.update({
        where: { productId_locationId: { productId, locationId } },
        data: { onHand: stock.onHand - qty },
      })
      await tx.opsStockMove.create({
        data: { productId, locationId, qty: -qty, reason: "FREE_ISSUE", ref: customerId },
      })
      await tx.opsFreeIssue.create({
        data: {
          direction: "OUT_CUSTOMER",
          productId,
          qty,
          customerId,
          sellerUserId: ctx.userId,
          note,
        },
      })
    })
    revalidatePath("/ops/achats")
    revalidatePath("/ops/stock")
    revalidatePath("/ops/tournees")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function recordSupplierFreeAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canPurchases && !ctx.canStock) throw new Error("Droit insuffisant")
    const productId = String(formData.get("productId"))
    const qty = Math.max(1, Math.round(Number(formData.get("qty") || 1)))
    const locationId = String(formData.get("locationId") || "") || null
    const supplierId = String(formData.get("supplierId") || "") || null
    const note = String(formData.get("note") || "Gratuité fournisseur hors réception") || null

    await prisma.$transaction(async (tx) => {
      await tx.opsFreeIssue.create({
        data: {
          direction: "IN_SUPPLIER",
          productId,
          qty,
          supplierId,
          sellerUserId: ctx.userId,
          note,
        },
      })
      if (locationId) {
        // Gratuité = stock à coût zéro : elle se vend comme le reste et fait baisser le prix de revient moyen.
        const [product, onHand] = await Promise.all([
          tx.opsProduct.findUnique({ where: { id: productId }, select: { costMillimes: true } }),
          tx.opsStock.aggregate({ where: { productId }, _sum: { onHand: true } }),
        ])
        if (product) {
          await tx.opsProduct.update({
            where: { id: productId },
            data: { costMillimes: nextAverageCost(onHand._sum.onHand ?? 0, product.costMillimes, qty, 0) },
          })
        }
        const stock = await tx.opsStock.findUnique({
          where: { productId_locationId: { productId, locationId } },
        })
        await tx.opsStock.upsert({
          where: { productId_locationId: { productId, locationId } },
          update: { onHand: (stock?.onHand ?? 0) + qty },
          create: { productId, locationId, onHand: qty, reserved: 0 },
        })
        await tx.opsStockMove.create({
          data: { productId, locationId, qty, reason: "FREE_GOODS", ref: supplierId },
        })
      }
    })
    revalidatePath("/ops/achats")
    revalidatePath("/ops/stock")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Période d'un objectif : « 2026-11 » (mois) ou « 2026 » (année). */
function goalKey(formData: FormData) {
  const period = formData.get("period") === "YEAR" ? "YEAR" : "MONTH"
  const raw = String(formData.get(period === "YEAR" ? "year" : "month") || "")
  if (period === "YEAR") {
    if (!/^\d{4}$/.test(raw)) throw new Error("Année invalide")
    return { period, key: raw }
  }
  return { period, key: /^\d{4}-\d{2}$/.test(raw) ? raw : monthKey() }
}

function goalTarget(formData: FormData, metric: string) {
  const value = Number(String(formData.get("target") || "").replace(/\s/g, "").replace(",", "."))
  if (!(value > 0)) throw new Error("Cible invalide")
  const money = ["TURNOVER", "MARGIN", "COLLECTION"].includes(metric)
  return money ? { targetMillimes: Math.round(value * 1000), targetCount: 0 } : { targetMillimes: 0, targetCount: Math.round(value) }
}

/**
 * Objectif pour la société, une équipe ou un ou plusieurs vendeurs (même cible pour chacun),
 * sur un mois ou une année, éventuellement limité à un article.
 */
export async function objectiveAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canObjectives && ctx.role !== "ADMIN") throw new Error("Droit insuffisant")
    const { period, key } = goalKey(formData)
    const metric = String(formData.get("metric") || "TURNOVER") as OpsObjectiveMetric
    const productId = String(formData.get("productId") || "") || null
    if (metric === "QUANTITY" && !productId) throw new Error("Choisissez l’article pour un objectif en quantité")
    const target = goalTarget(formData, metric)
    const scope = String(formData.get("scope") || "sellers")
    const sellers = formData.getAll("sellerUserIds").map(String).filter(Boolean)
    const teamId = scope === "team" ? String(formData.get("teamId") || "") || null : null
    if (scope === "sellers" && !sellers.length) throw new Error("Cochez au moins un vendeur")
    if (scope === "team" && !teamId) throw new Error("Choisissez l’équipe")
    const base = {
      month: key,
      period,
      metric,
      productId,
      activity: (String(formData.get("activity") || "") || null) as OpsActivity | null,
      note: String(formData.get("note") || "").trim() || null,
      ...target,
    }
    if (scope === "sellers") {
      await prisma.opsObjective.createMany({ data: sellers.map((sellerUserId) => ({ ...base, sellerUserId, teamId: null })) })
    } else {
      await prisma.opsObjective.create({ data: { ...base, sellerUserId: null, teamId } })
    }
    revalidatePath("/ops/objectifs")
    revalidatePath("/ops")
    revalidatePath("/ops/jour")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Modifier la cible ou la note d'un objectif. */
export async function updateObjectiveAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canObjectives && ctx.role !== "ADMIN") throw new Error("Droit insuffisant")
    const id = String(formData.get("id"))
    const goal = await prisma.opsObjective.findUnique({ where: { id } })
    if (!goal) throw new Error("Objectif introuvable")
    await prisma.opsObjective.update({
      where: { id },
      data: { ...goalTarget(formData, goal.metric), note: String(formData.get("note") || "").trim() || null },
    })
    revalidatePath("/ops/objectifs")
    revalidatePath("/ops")
    revalidatePath("/ops/jour")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Reprend les objectifs de la période précédente (mois ou année), avec une hausse en %. */
export async function copyObjectivesAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canObjectives && ctx.role !== "ADMIN") throw new Error("Droit insuffisant")
    const to = String(formData.get("to") || "")
    const from = String(formData.get("from") || "")
    if (!/^\d{4}(-\d{2})?$/.test(to) || !/^\d{4}(-\d{2})?$/.test(from)) throw new Error("Période invalide")
    const raisePct = Math.max(-50, Math.min(200, Number(formData.get("raisePct") || 0)))
    const factor = 1 + raisePct / 100
    const [source, existing] = await Promise.all([prisma.opsObjective.findMany({ where: { month: from } }), prisma.opsObjective.count({ where: { month: to } })])
    if (!source.length) throw new Error("Aucun objectif à reprendre sur la période précédente")
    if (existing > 0 && formData.get("replace") !== "1") throw new Error("Cette période a déjà des objectifs : cochez « Remplacer » pour les écraser")
    await prisma.$transaction([
      prisma.opsObjective.deleteMany({ where: { month: to } }),
      prisma.opsObjective.createMany({
        data: source.map((goal) => ({
          month: to,
          period: goal.period,
          metric: goal.metric,
          productId: goal.productId,
          activity: goal.activity,
          sellerUserId: goal.sellerUserId,
          teamId: goal.teamId,
          note: goal.note,
          targetMillimes: Math.round(goal.targetMillimes * factor),
          targetCount: Math.round(goal.targetCount * factor),
        })),
      }),
    ])
    revalidatePath("/ops/objectifs")
    revalidatePath("/ops")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function productAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canStock) throw new Error("Droit insuffisant")
    const imageUrl = await saveProductImage(formData, String(formData.get("sku") || "article").trim().replace(/[^A-Za-z0-9_-]/g, "_"))
    await prisma.opsProduct.create({
      data: {
        imageUrl,
        ...packagingFromForm(formData),
        sku: String(formData.get("sku")).trim(),
        barcode: String(formData.get("barcode") || "").trim() || null,
        name: String(formData.get("name")).trim(),
        activity: String(formData.get("activity") || "GROS") as OpsActivity,
        vatBp: Number(formData.get("vatBp")),
        sellMillimes: Math.round(Number(String(formData.get("sell")).replace(",", ".")) * 1000),
        shopMillimes: formData.get("shop") ? Math.round(Number(String(formData.get("shop")).replace(",", ".")) * 1000) || null : null,
        semiMillimes: formData.get("semi") ? Math.round(Number(String(formData.get("semi")).replace(",", ".")) * 1000) || null : null,
        ...(formData.has("cost") && ctx.canSeeCosts ? { costMillimes: Math.round(Number(String(formData.get("cost") || 0).replace(",", ".")) * 1000) } : {}),
      },
    })
    revalidatePath("/ops/stock")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function employeeAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canHr) throw new Error("Droit insuffisant")
    await prisma.opsEmployee.create({
      data: {
        name: String(formData.get("name")),
        poste: String(formData.get("poste")),
        ...contractData(formData),
        userId: String(formData.get("userId") || "") || null,
        teamId: String(formData.get("teamId") || "") || null,
        email: String(formData.get("email") || "") || null,
        phone: String(formData.get("phone") || "") || null,
        cin: String(formData.get("cin") || "") || null,
        cnssNumber: String(formData.get("cnssNumber") || "") || null,
        rib: String(formData.get("rib") || "") || null,
        hireDate: formData.get("hireDate") ? new Date(String(formData.get("hireDate"))) : new Date(),
        note: String(formData.get("note") || "") || null,
      },
    })
    revalidatePath("/ops/rh")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Contrat et rémunération : salarié, gérant sans contrat ou extra payé à la journée. */
function contractData(formData: FormData) {
  const contract = String(formData.get("contract") || "CDI") as OpsContract
  const isExtra = contract === "EXTRA"
  const salaried = !isExtra && contract !== "GERANT"
  const base = Math.round(Number(String(formData.get("base") || "0").replace(",", ".")) * 1000)
  const daily = Math.round(Number(String(formData.get("daily") || "0").replace(",", ".")) * 1000)
  if (salaried && !(base > 0)) throw new Error("Salaire de base obligatoire")
  if (isExtra && !(daily > 0)) throw new Error("Tarif par jour obligatoire pour un extra")
  const end = String(formData.get("contractEnd") || "")
  return {
    contract,
    baseMillimes: isExtra ? 0 : Math.max(0, base || 0),
    dailyMillimes: isExtra ? daily : 0,
    familyShares: salaried ? Math.max(0, Number(formData.get("familyShares") || 0)) : 0,
    leaveBalanceDays: salaried ? Math.max(0, Number(formData.get("leaveBalanceDays") || 0)) : 0,
    contractEnd: (isExtra || contract === "CDD") && end ? new Date(end) : null,
    extraKind: isExtra ? (formData.get("extraKind") === "REMPLACEMENT" ? "REMPLACEMENT" : "MISSION") : null,
    missionLabel: isExtra ? formText(formData, "missionLabel") : null,
    replacesEmployeeId: isExtra ? formText(formData, "replacesEmployeeId", 40) : null,
  }
}

/** Paiement d'un extra : charge « Extras » du mois (compte dans la marge nette). */
export async function payExtraAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canHr && !ctx.canFinance) throw new Error("Droit insuffisant")
    const employee = await prisma.opsEmployee.findUnique({ where: { id: String(formData.get("employeeId")) } })
    if (!employee || employee.contract !== "EXTRA") throw new Error("Extra introuvable")
    const days = Math.max(0, Number(String(formData.get("days") || "0").replace(",", ".")))
    const typed = Math.round(Number(String(formData.get("amount") || "").replace(",", ".")) * 1000)
    const amount = typed > 0 ? typed : Math.round(days * employee.dailyMillimes)
    if (!(amount > 0)) throw new Error("Montant à payer invalide")
    const month = /^\d{4}-\d{2}$/.test(String(formData.get("month"))) ? String(formData.get("month")) : monthKey()
    await prisma.opsExpense.create({
      data: {
        month,
        label: `Extra · ${employee.name}${days ? ` · ${days} j` : ""}${employee.missionLabel ? ` · ${employee.missionLabel}` : ""}`.slice(0, 190),
        category: "PAYROLL_EXTRA",
        amountMillimes: amount,
      },
    })
    revalidatePath("/ops/rh")
    revalidatePath("/ops/compta")
    revalidatePath("/ops")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function bonusMonthAction() {
  try {
    await buildBonusForMonth(monthKey())
    revalidatePath("/ops/rh")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function validateBonusAction(formData: FormData) {
  try {
    await validateBonus(String(formData.get("id")))
    revalidatePath("/ops/rh")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function payslipAction(formData: FormData) {
  try {
    await generatePayslip(String(formData.get("employeeId")), String(formData.get("month") || monthKey()))
    revalidatePath("/ops/rh")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function validatePayslipAction(formData: FormData) {
  try {
    await validatePayslip(String(formData.get("id")))
    revalidatePath("/ops/rh")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function expenseAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canFinance) throw new Error("Droit insuffisant")
    // Frais de voiture : rattachés à une voiture pour la répartir entre ses vendeurs.
    const vanId = String(formData.get("locationId") || "") || null
    if (vanId && !(await prisma.opsLocation.findFirst({ where: { id: vanId, kind: "VAN" }, select: { id: true } }))) throw new Error("Voiture inconnue")
    // Avec un fournisseur : facture à payer (Échéances), retenue à la source déduite au règlement, certificat.
    const supplierId = String(formData.get("supplierId") || "")
    if (supplierId) {
      const { createChargeWithSupplier } = await import("@/lib/ops/charges")
      const due = String(formData.get("dueDate") || "")
      await createChargeWithSupplier({
        supplierId,
        month: String(formData.get("month") || monthKey()),
        label: String(formData.get("label")),
        category: String(formData.get("category") || "OTHER") as Parameters<typeof createChargeWithSupplier>[0]["category"],
        activity: (String(formData.get("activity") || "") || null) as OpsActivity | null,
        amountMillimes: Math.round(Number(String(formData.get("amount") || "0").replace(",", ".")) * 1000),
        vatMillimes: Math.max(0, Math.round(Number(String(formData.get("vat") || "0").replace(",", ".")) * 1000) || 0),
        locationId: vanId,
        rasCode: String(formData.get("rasCode") || "") || null,
        timbre: formData.get("timbre") === "1",
        dueDate: due ? new Date(`${due}T12:00:00Z`) : null,
        invoiceRef: String(formData.get("invoiceRef") || "") || null,
      })
      revalidatePath("/ops/compta")
      revalidatePath("/ops/achats")
      revalidatePath("/ops/echeances")
      revalidatePath("/ops/fiscal")
      return { ok: true as const }
    }
    await prisma.opsExpense.create({
      data: {
        month: String(formData.get("month") || monthKey()),
        label: String(formData.get("label")),
        category: String(formData.get("category") || "OTHER") as
          | "RENT"
          | "MARKETING"
          | "PAYROLL_EXTRA"
          | "FUEL"
          | "TOLL"
          | "MAINTENANCE"
          | "VEHICLE_PAPERS"
          | "TELECOM"
          | "TRANSPORT"
          | "SUPPLIES"
          | "OTHER",
        activity: (String(formData.get("activity") || "") || null) as OpsActivity | null,
        amountMillimes: Math.round(Number(formData.get("amount")) * 1000),
        vatMillimes: Math.max(0, Math.round(Number(String(formData.get("vat") || "0").replace(",", ".")) * 1000) || 0),
        locationId: vanId,
      },
    })
    revalidatePath("/ops/compta")
    revalidatePath("/ops/fiscal")
    revalidatePath("/ops/performance")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function zoneAssignAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSettings && !ctx.canUsers) throw new Error("Droit insuffisant")
    const userId = String(formData.get("userId") || "")
    const zoneId = String(formData.get("zoneId") || "")
    if (!userId || !zoneId) throw new Error("Choisissez le vendeur et la zone")
    const existing = await prisma.opsSellerZone.findUnique({ where: { userId_zoneId: { userId, zoneId } } })
    if (!existing) {
      await prisma.opsSellerZone.create({ data: { userId, zoneId } })
      await prisma.opsZoneHistory.create({ data: { userId, zoneId, action: "ASSIGN", byUserId: ctx.userId } }).catch(() => undefined)
    }
    revalidatePath("/ops/reglages")
    revalidatePath("/ops/utilisateurs")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function roleTemplateAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSettings) throw new Error("Droit insuffisant")
    const templateKey = String(formData.get("template"))
    const template = OPS_ROLE_TEMPLATES[templateKey]
    if (!template) throw new Error("Profil inconnu")
    const { assertCanGive, assertCanManage } = await import("@/lib/ops/escalation")
    assertCanGive(ctx, template.keys)
    if (formData.get("userId")) await assertCanManage(ctx, String(formData.get("userId")))
    const key = `ops-${templateKey}`
    const role = await prisma.role.upsert({
      where: { key },
      update: { name: template.name },
      create: { key, name: template.name, businessUnit: "AMEN" },
    })
    const permissions = await prisma.permission.findMany({ where: { key: { in: template.keys } } })
    for (const permission of permissions) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      })
    }
    const userId = String(formData.get("userId") || "")
    {
      const { audit } = await import("@/lib/ops/grants")
      await audit(ctx.userId, "PROFIL_MODELE", role.key, { modele: templateKey, compte: userId || null })
    }
    if (userId) {
      await prisma.userRoleLink.upsert({
        where: { userId_roleId: { userId, roleId: role.id } },
        update: {},
        create: { userId, roleId: role.id },
      })
    }
    revalidatePath("/ops/reglages")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function pinAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    const pin = String(formData.get("pin") || "")
    const mode = String(formData.get("mode") || "unlock")
    if (mode === "set") {
      await savePin(ctx.userId, pin)
    } else {
      const result = await verifyPin(ctx.userId, pin)
      if (!result.ok) return { ok: false as const, error: "Code incorrect" }
    }
    const jar = await cookies()
    jar.set("ops_unlock", ctx.userId, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 12 })
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function sourcingAction(formData: FormData) {
  try {
    const doc = await createSale({
      kind: "SERVICE" as OpsDocKind,
      activity: "SOURCING",
      customerId: String(formData.get("customerId") || "") || null,
      note: String(formData.get("note") || "Prestation de sourcing"),
      lines: [
        {
          label: String(formData.get("label") || "Honoraires de sourcing"),
          qty: 1,
          unitHtMillimes: Math.round(Number(formData.get("amount")) * 1000),
        },
      ],
      payments: [
        {
          method: String(formData.get("method") || "TRANSFER") as OpsPayMethod,
          amountMillimes: Math.round(Number(formData.get("paid") || 0) * 1000),
        },
      ],
    })
    revalidatePath("/ops/sourcing")
    return { ok: true as const, number: doc.number }
  } catch (error) {
    return fail(error)
  }
}

/** Statut commercial et conseil au vendeur (droit « Plafond et délai de crédit »). */
function saleStatusFields(formData: FormData): { saleStatus?: string; alertNote?: string | null } {
  if (!formData.has("saleStatus")) return {}
  const value = String(formData.get("saleStatus"))
  const note = String(formData.get("alertNote") || "").trim().slice(0, 500) || null
  if (value === "BLOCKED" && !note) throw new Error("Indiquez le motif du blocage : le vendeur le verra")
  return { saleStatus: ["NORMAL", "CASH_ONLY", "BLOCKED"].includes(value) ? value : "NORMAL", alertNote: note }
}

export async function updateCustomerAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canCustomerEdit) throw new Error("Droit insuffisant : modifier les fiches clients")
    const id = String(formData.get("id"))
    await assertCustomerAccess(ctx, id)
    const status = formData.get("profileStatus")
    const before = await prisma.opsCustomer.findUnique({ where: { id }, select: { creditLimitMillimes: true, paymentDays: true, withholdingApplies: true, sellerUserId: true, active: true, saleStatus: true, alertNote: true } })
    const credit: { creditLimitMillimes?: number; paymentDays?: number; withholdingApplies?: boolean; saleStatus?: string; alertNote?: string | null } = ctx.canCustomerCredit
      ? {
          creditLimitMillimes: Math.round(Number(formData.get("creditLimit") || 0) * 1000),
          paymentDays: Number(formData.get("paymentDays") || 7),
          ...(formData.has("withholdingField") ? { withholdingApplies: formData.get("withholdingApplies") === "1" } : {}),
          ...saleStatusFields(formData),
        }
      : {}
    await prisma.opsCustomer.update({
      where: { id },
      data: {
        ...identityFields(formData),
        nickname: formText(formData, "nickname"),
        ...(status === "COMPLET" || status === "A_COMPLETER" ? { profileStatus: status } : {}),
        name: String(formData.get("name") || "").trim(),
        phone: String(formData.get("phone") || "") || null,
        city: String(formData.get("city") || "") || null,
        category: String(formData.get("category") || "DETAILLANT"),
        taxId: String(formData.get("taxId") || "") || null,
        address: String(formData.get("address") || "") || null,
        zoneId: String(formData.get("zoneId") || "") || null,
        lat: formData.get("lat") ? Number(formData.get("lat")) : null,
        lng: formData.get("lng") ? Number(formData.get("lng")) : null,
        ...credit,
        rating: Math.min(5, Math.max(1, Number(formData.get("rating") || 3))),
        visitEveryDays: Number(formData.get("visitEveryDays") || 7),
        active: formData.get("active") !== "0",
      },
    })
    {
      const { audit } = await import("@/lib/ops/grants")
      const changed = ctx.canCustomerCredit && before && (before.creditLimitMillimes !== credit.creditLimitMillimes || before.paymentDays !== credit.paymentDays)
      await audit(ctx.userId, changed ? "CLIENT_CREDIT" : "CLIENT_MODIFIE", id, changed ? { avant: { plafond: before?.creditLimitMillimes, delai: before?.paymentDays }, apres: { plafond: credit.creditLimitMillimes, delai: credit.paymentDays } } : undefined)
      if (before?.active && formData.get("active") === "0") await audit(ctx.userId, "CLIENT_DESACTIVE", id)
      if (credit.saleStatus && before && (before.saleStatus !== credit.saleStatus || (before.alertNote || null) !== (credit.alertNote ?? null))) {
        await audit(ctx.userId, "CLIENT_STATUT", id, { avant: { statut: before.saleStatus, conseil: before.alertNote }, apres: { statut: credit.saleStatus, conseil: credit.alertNote } })
      }
    }
    await savePartyPhotos(formData, { customerId: id }, ctx.userId)
    revalidatePath("/ops/clients")
    revalidatePath("/ops/carte")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function deleteCustomerAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSettings && !ctx.seeAllClients) throw new Error("Droit insuffisant")
    await prisma.opsCustomer.update({
      where: { id: String(formData.get("id")) },
      data: { active: false },
    })
    revalidatePath("/ops/clients")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function updateProductAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canStock) throw new Error("Droit insuffisant")
    const productId = String(formData.get("id"))
    const imageUrl = await saveProductImage(formData, productId)
    const packaging = packagingFromForm(formData)
    const before = await prisma.opsProduct.findUnique({ where: { id: productId }, select: { unitsPerCarton: true, costMillimes: true } })
    if (!before) throw new Error("Article introuvable")
    const cost = formData.has("cost") && ctx.canSeeCosts ? Math.round(Number(String(formData.get("cost") || 0).replace(",", ".")) * 1000) : null
    // 1 → N pièces par carton : le stock compté en cartons passe en pièces ;
    // compté en pièces, il reste tel quel et le prix de revient (par pièce) devient celui du carton.
    const fromSingle = before.unitsPerCarton === 1 && packaging.unitsPerCarton > 1
    const stockInCartons = formData.get("stockUnit") !== "UNIT"
    await prisma.$transaction(async (tx) => {
      if (fromSingle && stockInCartons) await convertCountsToPieces(tx, productId, packaging.unitsPerCarton)
      const costMillimes =
        fromSingle && !stockInCartons && (cost == null || cost === before.costMillimes) ? before.costMillimes * packaging.unitsPerCarton : cost
      await tx.opsProduct.update({
      where: { id: productId },
      data: {
        ...packaging,
        ...(costMillimes != null ? { costMillimes } : {}),
        ...(imageUrl ? { imageUrl } : formData.get("removeImage") === "1" ? { imageUrl: null } : {}),
        name: String(formData.get("name")),
        barcode: String(formData.get("barcode") || "") || null,
        vatBp: Number(formData.get("vatBp")),
        sellMillimes: Math.round(Number(String(formData.get("sell")).replace(",", ".")) * 1000),
        shopMillimes: formData.get("shop") ? Math.round(Number(String(formData.get("shop")).replace(",", ".")) * 1000) || null : null,
        semiMillimes: formData.get("semi") ? Math.round(Number(String(formData.get("semi")).replace(",", ".")) * 1000) || null : null,
        ...(isActivity(formData.get("activity")) ? { activity: formData.get("activity") as OpsActivity } : {}),
        active: formData.get("active") !== "0",
      },
      })
    })
    revalidatePath("/ops/stock")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function deleteProductAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canStock) throw new Error("Droit insuffisant")
    await prisma.opsProduct.update({
      where: { id: String(formData.get("id")) },
      data: { active: false },
    })
    revalidatePath("/ops/stock")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function cancelSaleAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canCancel) throw new Error("Droit insuffisant : annuler une vente")
    const { cancelSale } = await import("@/lib/ops/cancel")
    const result = await cancelSale(String(formData.get("id")))
    const { audit } = await import("@/lib/ops/grants")
    await audit(ctx.userId, result.kind === "avoir" ? "FACTURE_AVOIR" : "VENTE_ANNULEE", String(formData.get("id")), { numero: result.number })
    for (const path of ["/ops/stock", "/ops/echeances", "/ops/compta", "/ops/fiscal", "/ops/jour"]) revalidatePath(path)
    revalidatePath("/ops/ventes")
    revalidatePath("/ops")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function saveRolePermissionsAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSettings) throw new Error("Droit insuffisant")
    const roleId = String(formData.get("roleId"))
    const keys = formData.getAll("permission").map(String)
    const { assertCanGive, roleKeys } = await import("@/lib/ops/escalation")
    const before = await roleKeys([roleId])
    // Ajouter ou retirer un droit : seulement ceux qu'on a soi-même.
    const changed = [...keys.filter((key) => !before.includes(key)), ...before.filter((key) => !keys.includes(key))]
    assertCanGive(ctx, changed)
    const mine = await prisma.userRoleLink.findFirst({ where: { userId: ctx.userId, roleId } })
    if (mine && ctx.role !== "ADMIN") throw new Error("Vous ne pouvez pas modifier un profil que vous avez vous-même")
    const permissions = await prisma.permission.findMany({
      where: { key: { in: keys.length ? keys : ["amen:ops:access"] } },
      select: { id: true },
    })
    await prisma.rolePermission.deleteMany({ where: { roleId } })
    await prisma.rolePermission.createMany({
      data: permissions.map((permission) => ({ roleId, permissionId: permission.id })),
      skipDuplicates: true,
    })
    {
      const { audit } = await import("@/lib/ops/grants")
      await audit(ctx.userId, "PROFIL_DROITS", roleId, { ajoutes: keys.filter((key) => !before.includes(key)), retires: before.filter((key) => !keys.includes(key)) })
    }
    revalidatePath("/ops/reglages")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function createCustomRoleAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSettings) throw new Error("Droit insuffisant")
    const name = String(formData.get("name") || "").trim()
    if (!name) throw new Error("Nom obligatoire")
    const key = `ops-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`
    const role = await prisma.role.upsert({
      where: { key },
      update: { name },
      create: { key, name, businessUnit: "AMEN" },
    })
    const access = await prisma.permission.findUnique({ where: { key: "amen:ops:access" } })
    if (access) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: access.id } },
        update: {},
        create: { roleId: role.id, permissionId: access.id },
      })
    }
    revalidatePath("/ops/reglages")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function assignUserRoleAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSettings) throw new Error("Droit insuffisant")
    const userId = String(formData.get("userId"))
    const roleId = String(formData.get("roleId"))
    const remove = formData.get("remove") === "1"
    {
      const { assertCanGive, assertCanManage, roleKeys } = await import("@/lib/ops/escalation")
      await assertCanManage(ctx, userId)
      if (!remove) assertCanGive(ctx, await roleKeys([roleId]))
      const { audit } = await import("@/lib/ops/grants")
      await audit(ctx.userId, remove ? "PROFIL_RETIRE" : "PROFIL_DONNE", userId, { roleId })
    }
    if (remove) {
      await prisma.userRoleLink.delete({ where: { userId_roleId: { userId, roleId } } })
    } else {
      await prisma.userRoleLink.upsert({
        where: { userId_roleId: { userId, roleId } },
        update: {},
        create: { userId, roleId },
      })
    }
    revalidatePath("/ops/reglages")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function updateEmployeeAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canHr) throw new Error("Droit insuffisant")
    await prisma.opsEmployee.update({
      where: { id: String(formData.get("id")) },
      data: {
        name: String(formData.get("name")),
        poste: String(formData.get("poste")),
        ...contractData(formData),
        teamId: String(formData.get("teamId") || "") || null,
        email: String(formData.get("email") || "") || null,
        phone: String(formData.get("phone") || "") || null,
        cin: String(formData.get("cin") || "") || null,
        cnssNumber: String(formData.get("cnssNumber") || "") || null,
        rib: String(formData.get("rib") || "") || null,
        hireDate: formData.get("hireDate") ? new Date(String(formData.get("hireDate"))) : undefined,
        note: String(formData.get("note") || "") || null,
        active: formData.get("active") !== "0",
      },
    })
    revalidatePath("/ops/rh")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function leaveRequestAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canHr) throw new Error("Droit insuffisant")
    const startDate = new Date(String(formData.get("startDate")))
    const endDate = new Date(String(formData.get("endDate")))
    if (endDate < startDate) throw new Error("Date de fin invalide")
    const days = Math.max(1, Math.round(Number(formData.get("days") || 1)))
    await prisma.opsLeaveRequest.create({
      data: {
        employeeId: String(formData.get("employeeId")),
        kind: String(formData.get("kind") || "ANNUAL") as "ANNUAL" | "SICK" | "UNPAID" | "SPECIAL" | "MATERNITY",
        startDate,
        endDate,
        days,
        reason: String(formData.get("reason") || "") || null,
        status: "PENDING",
      },
    })
    revalidatePath("/ops/rh")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function decideLeaveAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canHr && !ctx.canValidateBonus) throw new Error("Droit insuffisant")
    const id = String(formData.get("id"))
    const decision = String(formData.get("decision") || "APPROVED") as "APPROVED" | "REJECTED" | "CANCELLED"
    const leave = await prisma.opsLeaveRequest.findUnique({ where: { id }, include: { employee: true } })
    if (!leave || leave.status !== "PENDING") throw new Error("Demande déjà traitée")
    await prisma.$transaction(async (tx) => {
      await tx.opsLeaveRequest.update({
        where: { id },
        data: { status: decision, decidedBy: ctx.userId, decidedAt: new Date() },
      })
      if (decision === "APPROVED" && leave.kind === "ANNUAL") {
        const next = Math.max(0, leave.employee.leaveBalanceDays - leave.days)
        await tx.opsEmployee.update({ where: { id: leave.employeeId }, data: { leaveBalanceDays: next } })
      }
    })
    revalidatePath("/ops/rh")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function resignEmployeeAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canHr) throw new Error("Droit insuffisant")
    const employeeId = String(formData.get("employeeId"))
    const reason = String(formData.get("reason") || "DEMISSION")
    const exitedAt = formData.get("exitedAt") ? new Date(String(formData.get("exitedAt"))) : new Date()
    const employee = await prisma.opsEmployee.findUnique({ where: { id: employeeId } })
    if (!employee) throw new Error("Salarié introuvable")
    if (employee.leftAt) throw new Error("Déjà sorti des effectifs")

    const openBonuses = await prisma.opsBonusStatement.findMany({
      where: { employeeId, status: { in: ["DRAFT", "VALIDATED"] } },
    })
    const bonusDue = openBonuses.reduce((s, b) => s + b.amountMillimes + b.annualComplementMillimes, 0)
    const leaveDays = employee.leaveBalanceDays
    const daily = Math.round(employee.baseMillimes / 26)
    const leavePay = leaveDays * daily

    await prisma.$transaction(async (tx) => {
      await tx.opsEmployee.update({
        where: { id: employeeId },
        data: { active: false, leftAt: exitedAt, leftReason: reason },
      })
      await tx.opsExitSettlement.create({
        data: {
          employeeId,
          exitedAt,
          reason,
          leaveDaysDue: leaveDays,
          leavePayMillimes: leavePay,
          bonusDueMillimes: bonusDue,
          status: "DRAFT",
          note: String(formData.get("note") || "") || null,
        },
      })
    })
    revalidatePath("/ops/rh")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function closeExitSettlementAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canHr && !ctx.canFinance) throw new Error("Droit insuffisant")
    const id = String(formData.get("id"))
    const settlement = await prisma.opsExitSettlement.findUnique({ where: { id } })
    if (!settlement || settlement.status === "CLOSED") throw new Error("Clôture déjà faite")
    await prisma.$transaction(async (tx) => {
      await tx.opsBonusStatement.updateMany({
        where: { employeeId: settlement.employeeId, status: { in: ["DRAFT", "VALIDATED"] } },
        data: { status: "SETTLED" },
      })
      await tx.opsEmployee.update({
        where: { id: settlement.employeeId },
        data: { leaveBalanceDays: 0 },
      })
      await tx.opsExitSettlement.update({
        where: { id },
        data: {
          status: "CLOSED",
          closedBy: ctx.userId,
          closedAt: new Date(),
          leavePayMillimes: formData.get("leavePay")
            ? Math.round(Number(formData.get("leavePay")) * 1000)
            : settlement.leavePayMillimes,
          bonusDueMillimes: formData.get("bonusDue")
            ? Math.round(Number(formData.get("bonusDue")) * 1000)
            : settlement.bonusDueMillimes,
          note: String(formData.get("note") || settlement.note || "") || null,
        },
      })
    })
    revalidatePath("/ops/rh")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function updateSupplierAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canPurchases) throw new Error("Droit insuffisant")
    const supplierId = String(formData.get("id"))
    const status = formData.get("profileStatus")
    await prisma.opsSupplier.update({
      where: { id: supplierId },
      data: {
        ...supplierIdentity(formData),
        ...(status === "COMPLET" || status === "A_COMPLETER" ? { profileStatus: status } : {}),
        name: String(formData.get("name")),
        currency: String(formData.get("currency") || "TND"),
        taxId: String(formData.get("taxId") || "") || null,
        phone: String(formData.get("phone") || "") || null,
        city: String(formData.get("city") || "") || null,
        address: String(formData.get("address") || "") || null,
        paymentDays: Number(formData.get("paymentDays") || 30),
        category: String(formData.get("category") || "MARCHANDISE"),
        rating: Math.min(5, Math.max(1, Number(formData.get("rating") || 3))),
      },
    })
    await savePartyPhotos(formData, { supplierId }, ctx.userId)
    revalidatePath("/ops/achats")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function deactivateDealAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canPurchases) throw new Error("Droit insuffisant")
    await prisma.opsSupplierDeal.update({
      where: { id: String(formData.get("id")) },
      data: { active: false },
    })
    revalidatePath("/ops/achats")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function updateLocationAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canStock && !ctx.canSettings) throw new Error("Droit insuffisant")
    await prisma.opsLocation.update({
      where: { id: String(formData.get("id")) },
      data: {
        name: String(formData.get("name")),
        address: String(formData.get("address") || "") || null,
        lat: formData.get("lat") ? Number(formData.get("lat")) : null,
        lng: formData.get("lng") ? Number(formData.get("lng")) : null,
        plate: String(formData.get("plate") || "") || null,
        odometerKm: formData.get("odometerKm") ? Number(formData.get("odometerKm")) : null,
        sellerUserId: String(formData.get("sellerUserId") || "") || null,
      },
    })
    revalidatePath("/ops/stock")
    revalidatePath("/ops/carte")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function deleteObjectiveAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canObjectives && !ctx.canSettings) throw new Error("Droit insuffisant")
    await prisma.opsObjective.delete({ where: { id: String(formData.get("id")) } })
    revalidatePath("/ops/objectifs")
    revalidatePath("/ops")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function deleteExpenseAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canFinance) throw new Error("Droit insuffisant")
    const expense = await prisma.opsExpense.findUnique({ where: { id: String(formData.get("id")) } })
    if (!expense) throw new Error("Charge introuvable")
    // Charge avec facture fournisseur : on retire aussi la facture, tant qu'elle n'est pas réglée.
    if (expense.purchaseId) {
      const purchase = await prisma.opsPurchase.findUnique({ where: { id: expense.purchaseId }, include: { _count: { select: { payments: true } } } })
      if (purchase && (purchase._count.payments > 0 || purchase.paidMillimes > 0)) throw new Error(`La facture ${purchase.number} a déjà un règlement : on ne la supprime pas`)
      await prisma.$transaction([
        prisma.opsExpense.delete({ where: { id: expense.id } }),
        ...(purchase
          ? [prisma.opsLedgerLine.deleteMany({ where: { ref: purchase.number } }), prisma.opsPurchase.delete({ where: { id: purchase.id } })]
          : []),
      ])
      revalidatePath("/ops/compta")
      revalidatePath("/ops/achats")
      revalidatePath("/ops/echeances")
      return { ok: true as const }
    }
    await prisma.opsExpense.delete({ where: { id: expense.id } })
    revalidatePath("/ops/compta")
    revalidatePath("/ops")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Crédit de TVA existant avant l'utilisation de l'application (repris de la dernière déclaration). */
export async function saveVatOpeningAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canFinance && !ctx.canSettings) throw new Error("Droit insuffisant")
    const month = String(formData.get("month") || "")
    if (!/^\d{4}-\d{2}$/.test(month)) throw new Error("Mois invalide")
    const amount = Math.max(0, Math.round(Number(String(formData.get("amount") || "0").replace(/\s/g, "").replace(",", ".")) * 1000) || 0)
    await getOpsSettings()
    await prisma.opsSettings.update({ where: { id: "default" }, data: { vatCreditOpeningMonth: month, vatCreditOpeningMillimes: amount } })
    revalidatePath("/ops/fiscal")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function saveLegalIdentityAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canFinance && !ctx.canSettings) throw new Error("Droit insuffisant")
    await prisma.opsSettings.upsert({
      where: { id: "default" },
      update: {
        legalName: String(formData.get("legalName") || "Amen Global Assistance"),
        legalAddress: String(formData.get("legalAddress") || "") || null,
        legalCity: String(formData.get("legalCity") || "") || null,
        taxId: String(formData.get("taxId") || "") || null,
        rcNumber: String(formData.get("rcNumber") || "") || null,
        capitalTnd: String(formData.get("capitalTnd") || "") || null,
        phone: String(formData.get("phone") || "") || null,
        email: String(formData.get("email") || "") || null,
        bankIban: String(formData.get("bankIban") || "") || null,
        elfatooraMode: String(formData.get("elfatooraMode") || "OFF"),
        timbreMillimes: Number(formData.get("timbreMillimes") || 1000),
      },
      create: {
        id: "default",
        legalName: String(formData.get("legalName") || "Amen Global Assistance"),
        legalAddress: String(formData.get("legalAddress") || "") || null,
        legalCity: String(formData.get("legalCity") || "") || null,
        taxId: String(formData.get("taxId") || "") || null,
        bonusConfig: {},
        payrollConfig: {},
      },
    })
    revalidatePath("/ops/fiscal")
    revalidatePath("/ops/compta")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function savePayrollConfigAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canHr && !ctx.canSettings && !ctx.canFinance) throw new Error("Droit insuffisant")
    const settings = await prisma.opsSettings.findUnique({ where: { id: "default" } })
    const current = (settings?.payrollConfig as Record<string, unknown>) || {}
    const payrollConfig = {
      ...current,
      cnssEmployeeBp: Number(formData.get("cnssEmployeeBp") || 918),
      cnssEmployerBp: Number(formData.get("cnssEmployerBp") || 1657),
      tfpBp: Number(formData.get("tfpBp") || 200),
      foprolosBp: Number(formData.get("foprolosBp") || 100),
    }
    await prisma.opsSettings.upsert({
      where: { id: "default" },
      update: { payrollConfig },
      create: { id: "default", bonusConfig: {}, payrollConfig },
    })
    revalidatePath("/ops/fiscal")
    revalidatePath("/ops/rh")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function prepareFiscalMonthAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canFinance) throw new Error("Droit insuffisant")
    const month = String(formData.get("month") || monthKey())
    const [year, mon] = month.split("-").map(Number)
    const from = new Date(year, mon - 1, 1)
    const to = new Date(year, mon, 1)
    const docs = await prisma.opsDocument.findMany({
      where: { createdAt: { gte: from, lt: to }, status: { not: "CANCELLED" }, kind: { in: ["INVOICE", "SERVICE"] } },
      select: { id: true, number: true, totalMillimes: true, vatMillimes: true, htMillimes: true },
    })
    const vatTotal = docs.reduce((sum, doc) => sum + doc.vatMillimes, 0)
    const htTotal = docs.reduce((sum, doc) => sum + doc.htMillimes, 0)
    await prisma.opsFiscalEvent.createMany({
      data: [
        {
          kind: "TVA_DECLARE",
          month,
          status: "READY",
          payload: { pieces: docs.length, htMillimes: htTotal, vatMillimes: vatTotal },
          externalRef: `TVA-${month}`,
        },
        {
          kind: "EL_FATOORA",
          month,
          status: "DRAFT",
          payload: { invoices: docs.map((doc) => doc.number), note: "Lot prêt — envoi selon mode El Fatoora" },
          externalRef: `EF-${month}`,
        },
        {
          kind: "TEJ",
          month,
          status: "DRAFT",
          payload: { note: "Certificats de retenue à la source — à compléter par le comptable" },
          externalRef: `TEJ-${month}`,
        },
        {
          kind: "CNSS_DECLARE",
          month,
          status: "DRAFT",
          payload: { note: "Déclaration CNSS mensuelle à partir des bulletins validés" },
          externalRef: `CNSS-${month}`,
        },
      ],
    })
    revalidatePath("/ops/fiscal")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function renameRoleAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSettings) throw new Error("Droit insuffisant")
    const name = String(formData.get("name") || "").trim()
    if (!name) throw new Error("Nom obligatoire")
    await prisma.role.update({
      where: { id: String(formData.get("roleId")) },
      data: { name },
    })
    revalidatePath("/ops/reglages")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function deleteRoleAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSettings) throw new Error("Droit insuffisant")
    const roleId = String(formData.get("roleId"))
    const role = await prisma.role.findUnique({ where: { id: roleId } })
    if (!role) throw new Error("Profil introuvable")
    if (role.isSystem) throw new Error("Profil système non supprimable")
    await prisma.userRoleLink.deleteMany({ where: { roleId } })
    await prisma.rolePermission.deleteMany({ where: { roleId } })
    await prisma.role.delete({ where: { id: roleId } })
    revalidatePath("/ops/reglages")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function createOpsUserAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canUsers) throw new Error("Droit insuffisant")
    const email = String(formData.get("email") || "").trim().toLowerCase()
    const name = String(formData.get("name") || "").trim()
    const password = String(formData.get("password") || "")
    const legacyRole = String(formData.get("legacyRole") || "AGENT") as "ADMIN" | "AGENT"
    const roleId = String(formData.get("roleId") || "")
    if (!email) throw new Error("E-mail obligatoire")
    if (legacyRole === "ADMIN" && ctx.role !== "ADMIN") throw new Error("Seule la Direction peut créer un compte Direction")
    if (legacyRole !== "ADMIN" && !roleId) throw new Error("Choisissez son rôle : sans rôle, il ne verrait rien")
    // Sans mot de passe, le compte se connecte seulement avec Google (même adresse e-mail).
    if (password && password.length < 6) throw new Error("Mot de passe trop court (6 min)")
    const bcrypt = await import("bcryptjs")
    const hashed = password ? await bcrypt.hash(password, 10) : null
    // Adresse déjà connue : souvent une première connexion Google, qui crée un compte client invisible ici.
    const existing = await prisma.user.findFirst({ where: { email }, select: { id: true, role: true, name: true } })
    if (existing && existing.role !== "CLIENT") {
      throw new Error(`Cette adresse a déjà un compte équipe${existing.name ? ` (${existing.name})` : ""} : retrouvez-le dans la liste et modifiez-le`)
    }
    const created = existing
      ? // Compte client (site ou première connexion Google) : il devient le compte équipe, sans perdre sa connexion Google.
        await prisma.user.update({
          where: { id: existing.id },
          data: { role: legacyRole, ...(name ? { name } : {}), ...(hashed ? { password: hashed } : {}) },
        })
      : await prisma.user.create({
          data: {
            email,
            name: name || null,
            password: hashed,
            role: legacyRole,
          },
        })
    if (existing) {
      const { audit } = await import("@/lib/ops/grants")
      await audit(ctx.userId, "COMPTE_MODIFIE", created.id, { statut: legacyRole, origine: "compte client existant" })
    }
    if (roleId) {
      const { assertCanGive, roleKeys } = await import("@/lib/ops/escalation")
      assertCanGive(ctx, await roleKeys([roleId]))
      await prisma.userRoleLink.upsert({
        where: { userId_roleId: { userId: created.id, roleId } },
        update: {},
        create: { userId: created.id, roleId },
      })
    }
    revalidatePath("/ops/utilisateurs")
    revalidatePath("/ops/reglages")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function updateOpsUserAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canUsers) throw new Error("Droit insuffisant")
    const id = String(formData.get("id"))
    const email = String(formData.get("email") || "").trim().toLowerCase()
    const name = String(formData.get("name") || "").trim()
    const password = String(formData.get("password") || "")
    const legacyRole = String(formData.get("legacyRole") || "AGENT") as "ADMIN" | "AGENT"
    const target = await prisma.user.findUnique({ where: { id }, select: { role: true } })
    if (!target) throw new Error("Compte introuvable")
    if (id !== ctx.userId) {
      const { assertCanManage } = await import("@/lib/ops/escalation")
      await assertCanManage(ctx, id)
      const { audit } = await import("@/lib/ops/grants")
      await audit(ctx.userId, "COMPTE_MODIFIE", id, { statut: legacyRole })
    }
    // Un compte Direction ne peut être modifié (ou créé par promotion) que par la Direction.
    if ((target.role === "ADMIN" || legacyRole === "ADMIN") && ctx.role !== "ADMIN") throw new Error("Seule la Direction peut modifier un compte Direction")
    const data: { email?: string; name?: string | null; password?: string; role?: "ADMIN" | "AGENT" } = {
      email,
      name: name || null,
      role: legacyRole,
    }
    if (password) {
      if (password.length < 6) throw new Error("Mot de passe trop court (6 min)")
      const bcrypt = await import("bcryptjs")
      data.password = await bcrypt.hash(password, 10)
    }
    await prisma.user.update({ where: { id }, data })
    revalidatePath("/ops/utilisateurs")
    revalidatePath("/ops/reglages")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Voiture du jour du vendeur (remplacement, panne), avec transfert du stock si demandé. */
export async function switchVanAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSell && ctx.role !== "ADMIN") throw new Error("Droit insuffisant")
    const { switchVan } = await import("@/lib/ops/vans")
    await switchVan(ctx, { toId: String(formData.get("toId") || ""), moveStock: formData.get("moveStock") === "1" })
    for (const path of ["/ops/jour", "/ops/terrain", "/ops/sortie", "/ops/tournees", "/ops/stock"]) revalidatePath(path)
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

function checkNewPassword(formData: FormData) {
  const password = String(formData.get("newPassword") || "")
  const confirm = String(formData.get("confirmPassword") || "")
  if (password.length < 8) throw new Error("Mot de passe trop court : 8 caractères minimum")
  if (password !== confirm) throw new Error("Les deux mots de passe ne sont pas identiques")
  return password
}

/** Nouveau mot de passe d'un utilisateur, fixé par un responsable des comptes. */
export async function setUserPasswordAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canUsers) throw new Error("Droit insuffisant")
    const id = String(formData.get("id"))
    const target = await prisma.user.findUnique({ where: { id }, select: { role: true } })
    if (!target) throw new Error("Compte introuvable")
    if (target.role === "ADMIN" && ctx.role !== "ADMIN") throw new Error("Seule la Direction peut changer le mot de passe d’un compte Direction")
    // Pas de prise de contrôle d'un compte plus puissant que soi par son mot de passe.
    if (id !== ctx.userId) {
      const { assertCanManage } = await import("@/lib/ops/escalation")
      await assertCanManage(ctx, id)
    }
    const password = checkNewPassword(formData)
    const bcrypt = await import("bcryptjs")
    await prisma.user.update({ where: { id }, data: { password: await bcrypt.hash(password, 10) } })
    {
      const { audit } = await import("@/lib/ops/grants")
      await audit(ctx.userId, "MOT_DE_PASSE_CHANGE", id)
    }
    revalidatePath("/ops/utilisateurs")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Chacun change son propre mot de passe (l'actuel est demandé s'il en a un). */
export async function changeOwnPasswordAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    const user = await prisma.user.findUnique({ where: { id: ctx.userId }, select: { password: true } })
    if (!user) throw new Error("Compte introuvable")
    const bcrypt = await import("bcryptjs")
    if (user.password) {
      const current = String(formData.get("currentPassword") || "")
      if (!current || !(await bcrypt.compare(current, user.password))) throw new Error("Mot de passe actuel incorrect")
    }
    const password = checkNewPassword(formData)
    await prisma.user.update({ where: { id: ctx.userId }, data: { password: await bcrypt.hash(password, 10) } })
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function deleteOpsUserAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canUsers) throw new Error("Droit insuffisant")
    const id = String(formData.get("id"))
    if (id === ctx.userId) throw new Error("Vous ne pouvez pas supprimer votre propre compte")
    {
      const { assertCanManage } = await import("@/lib/ops/escalation")
      await assertCanManage(ctx, id)
      const { audit } = await import("@/lib/ops/grants")
      await audit(ctx.userId, "COMPTE_SUPPRIME", id)
    }
    await prisma.userRoleLink.deleteMany({ where: { userId: id } })
    {
      const gone = await prisma.opsSellerZone.findMany({ where: { userId: id }, select: { zoneId: true } })
      await prisma.opsSellerZone.deleteMany({ where: { userId: id } })
      if (gone.length) await prisma.opsZoneHistory.createMany({ data: gone.map((row) => ({ userId: id, zoneId: row.zoneId, action: "REMOVE", byUserId: ctx.userId })) }).catch(() => undefined)
    }
    await prisma.opsPin.delete({ where: { userId: id } }).catch(() => undefined)
    // Soft approach: demote to CLIENT instead of hard delete if linked data exists
    try {
      await prisma.user.delete({ where: { id } })
    } catch {
      await prisma.user.update({
        where: { id },
        data: { role: "CLIENT", password: null, name: `[désactivé] ${String(formData.get("name") || id)}` },
      })
      await prisma.userRoleLink.deleteMany({ where: { userId: id } })
    }
    revalidatePath("/ops/utilisateurs")
    revalidatePath("/ops/reglages")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function setUserRolesAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canUsers && !ctx.canSettings) throw new Error("Droit insuffisant")
    const userId = String(formData.get("userId"))
    const requestedRoleIds = formData.getAll("roleId").map(String).filter(Boolean)
    const opsRoles = requestedRoleIds.length
      ? await prisma.role.findMany({
          where: { id: { in: requestedRoleIds }, key: { startsWith: "ops-" } },
          select: { id: true },
        })
      : []
    const roleIds = opsRoles.map((role) => role.id)
    {
      const { assertCanGive, assertCanManage, roleKeys } = await import("@/lib/ops/escalation")
      await assertCanManage(ctx, userId)
      assertCanGive(ctx, await roleKeys(roleIds))
      const { audit } = await import("@/lib/ops/grants")
      await audit(ctx.userId, "PROFILS_COMPTE", userId, { roles: roleIds })
    }
    await prisma.userRoleLink.deleteMany({
      where: { userId, role: { key: { startsWith: "ops-" } } },
    })
    if (roleIds.length) {
      await prisma.userRoleLink.createMany({
        data: roleIds.map((roleId) => ({ userId, roleId })),
        skipDuplicates: true,
      })
    }
    revalidatePath("/ops/utilisateurs")
    revalidatePath("/ops/reglages")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Nouveau dépôt, magasin ou voiture de tournée. */
export async function createLocationAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canStock && !ctx.canSettings) throw new Error("Droit insuffisant")
    const kind = String(formData.get("kind") || "VAN")
    if (!["DEPOT", "VAN", "SHOP"].includes(kind)) throw new Error("Type d’emplacement inconnu")
    const name = String(formData.get("name") || "").trim()
    if (!name) throw new Error("Donnez un nom")
    await prisma.opsLocation.create({
      data: {
        name,
        kind: kind as "DEPOT" | "VAN" | "SHOP",
        address: String(formData.get("address") || "") || null,
        plate: String(formData.get("plate") || "") || null,
        sellerUserId: String(formData.get("sellerUserId") || "") || null,
        lat: formData.get("lat") ? Number(formData.get("lat")) : null,
        lng: formData.get("lng") ? Number(formData.get("lng")) : null,
      },
    })
    revalidatePath("/ops/stock")
    revalidatePath("/ops/carte")
    revalidatePath("/ops/utilisateurs")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Nouvelle zone commerciale (ville + secteur). */
export async function createZoneAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSettings && !ctx.canUsers) throw new Error("Droit insuffisant")
    const name = String(formData.get("name") || "").trim()
    const city = String(formData.get("city") || "").trim()
    if (!name || !city) throw new Error("Nom et ville obligatoires")
    await prisma.opsZone.create({
      data: { name, city, governorate: matchGovernorate(formText(formData, "governorate")), delegation: formText(formData, "delegation") },
    })
    revalidatePath("/ops/utilisateurs")
    revalidatePath("/ops/clients")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Catégories de clients permises à un vendeur (aucune cochée = toutes). */
export async function setUserCategoriesAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSettings && !ctx.canUsers) throw new Error("Droit insuffisant")
    const userId = String(formData.get("userId") || "")
    if (!userId) throw new Error("Vendeur manquant")
    const { CUSTOMER_TYPES } = await import("@/lib/ops/customer-types")
    const known = new Set(CUSTOMER_TYPES.map((item) => item.value))
    const categories = [...new Set(formData.getAll("category").map(String).filter((value) => known.has(value)))]
    await prisma.$transaction([
      prisma.opsUserCategory.deleteMany({ where: { userId } }),
      ...(categories.length ? [prisma.opsUserCategory.createMany({ data: categories.map((category) => ({ userId, category })) })] : []),
    ])
    const { audit } = await import("@/lib/ops/grants")
    await audit(ctx.userId, "VENDEUR_CATEGORIES", userId, { categories: categories.length ? categories : "toutes" })
    revalidatePath("/ops/utilisateurs")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Retire une zone d'un vendeur. */
export async function zoneUnassignAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canSettings && !ctx.canUsers) throw new Error("Droit insuffisant")
    const [userId, zoneId] = String(formData.get("id") || "").split(":")
    const removed = await prisma.opsSellerZone.deleteMany({ where: { userId, zoneId } })
    if (removed.count) await prisma.opsZoneHistory.create({ data: { userId, zoneId, action: "REMOVE", byUserId: ctx.userId } }).catch(() => undefined)
    revalidatePath("/ops/utilisateurs")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}


/** Remplace l'échéancier d'une facture fournisseur (le reste à payer est réparti selon les %). */
/** Dépôts, magasins et voitures auxquels un utilisateur a accès (sans le droit « Tout le stock »). */
export async function setUserLocationsAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canUsers) throw new Error("Droit insuffisant")
    const userId = String(formData.get("userId") || "")
    if (!userId) throw new Error("Utilisateur manquant")
    const ids = [...new Set(formData.getAll("locationId").map(String).filter(Boolean))]
    const valid = await prisma.opsLocation.findMany({ where: { id: { in: ids } }, select: { id: true } })
    await prisma.$transaction([
      prisma.opsUserLocation.deleteMany({ where: { userId } }),
      prisma.opsUserLocation.createMany({ data: valid.map((row) => ({ userId, locationId: row.id })) }),
    ])
    revalidatePath("/ops/utilisateurs")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Ligne du barème de retenue à la source (taux en %, seuil en TND TTC). */
export async function withholdingRuleAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canFinance && !ctx.canSettings) throw new Error("Droit insuffisant")
    const label = formText(formData, "label", 120)
    if (!label) throw new Error("Libellé obligatoire")
    const rate = Number(String(formData.get("rate") || "").replace(",", "."))
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw new Error("Taux invalide")
    const threshold = Number(String(formData.get("threshold") || "0").replace(/\s/g, "").replace(",", "."))
    const scope = formData.get("scope") === "VENTE" ? "VENTE" : "ACHAT"
    const code =
      formText(formData, "code", 40) ||
      label
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "_")
        .replace(/^_|_$/g, "")
        .slice(0, 30)
    const data = {
      label,
      rateBp: Math.round(rate * 100),
      thresholdMillimes: Math.max(0, Math.round((Number.isFinite(threshold) ? threshold : 0) * 1000)),
      base: formData.get("base") === "HT" ? "HT" : "TTC",
      scope,
      active: formData.get("active") !== "0",
      note: formText(formData, "note", 191),
    }
    await prisma.opsWithholdingRule.upsert({ where: { code }, update: data, create: { code, sort: 50, ...data } })
    revalidatePath("/ops/fiscal")
    revalidatePath("/ops/achats")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Classement groupé : l'activité de plusieurs articles en une fois (champs activity_<id>). */
export async function classifyProductsAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canStock) throw new Error("Droit insuffisant")
    const changes = new Map<OpsActivity, string[]>()
    for (const [key, value] of formData.entries()) {
      if (!key.startsWith("activity_") || !isActivity(value)) continue
      const list = changes.get(value as OpsActivity) ?? []
      list.push(key.slice("activity_".length))
      changes.set(value as OpsActivity, list)
    }
    for (const [activity, ids] of changes) {
      await prisma.opsProduct.updateMany({ where: { id: { in: ids }, activity: { not: activity } }, data: { activity } })
    }
    revalidatePath("/ops/stock")
    revalidatePath("/ops/terrain")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Activités auxquelles un utilisateur est limité (aucune cochée = toutes). */
export async function setUserActivitiesAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canUsers) throw new Error("Droit insuffisant")
    const userId = String(formData.get("userId") || "")
    if (!userId) throw new Error("Utilisateur manquant")
    const picked = [...new Set(formData.getAll("activity").map(String).filter(isActivity))] as OpsActivity[]
    await prisma.$transaction([
      prisma.opsUserActivity.deleteMany({ where: { userId } }),
      prisma.opsUserActivity.createMany({ data: picked.map((activity) => ({ userId, activity })) }),
    ])
    revalidatePath("/ops/utilisateurs")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function setPurchaseDuesAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canPurchases && !ctx.canFinance) throw new Error("Droit insuffisant")
    const { buildSchedule, readScheduleForm } = await import("@/lib/ops/purchase-dues")
    const { purchaseDebt } = await import("@/lib/ops/ras")
    const purchaseId = String(formData.get("purchaseId"))
    const purchase = await prisma.opsPurchase.findUnique({ where: { id: purchaseId } })
    if (!purchase) throw new Error("Facture introuvable")
    const schedule = readScheduleForm(formData)
    if (!schedule.length) throw new Error("Ajoutez au moins une échéance")
    // Les échéances couvrent toute la facture : les règlements déjà faits soldent les premières.
    const rows = buildSchedule(purchaseDebt(purchase), schedule)
    await prisma.$transaction([
      prisma.opsPurchaseDue.deleteMany({ where: { purchaseId } }),
      prisma.opsPurchaseDue.createMany({ data: rows.map((row) => ({ purchaseId, ...row })) }),
      prisma.opsPurchase.update({ where: { id: purchaseId }, data: { dueDate: rows[0].dueDate } }),
    ])
    revalidatePath("/ops/achats")
    revalidatePath("/ops/echeances")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Création rapide d'un fournisseur depuis une saisie (achat, gratuité) : renvoie la fiche pour la choisir aussitôt. */
export async function quickSupplierAction(input: { name: string; taxId?: string; phone?: string; taxRegime?: string }) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canPurchases && !ctx.canSell && !ctx.canStock) throw new Error("Droit insuffisant")
    const name = String(input.name || "").trim()
    if (name.length < 2) throw new Error("Nom du fournisseur obligatoire")
    const regime = ["REEL", "FORFAITAIRE", "EXONERE", "ETRANGER"].includes(String(input.taxRegime)) ? String(input.taxRegime) : "REEL"
    const supplier = await prisma.opsSupplier.create({
      data: {
        name,
        taxId: String(input.taxId || "").trim() || null,
        phone: String(input.phone || "").trim() || null,
        taxRegime: regime,
        createdByUserId: ctx.userId,
        profileStatus: "A_COMPLETER",
      },
      select: { id: true, name: true, taxRegime: true, withholdingCode: true },
    })
    revalidatePath("/ops/achats")
    return { ok: true as const, supplier }
  } catch (error) {
    return fail(error)
  }
}

/** Création rapide d'un article depuis une saisie (achat, vente, chargement). */
type QuickProductInput = { name: string; sku?: string; sell?: number; vatBp?: number; activity?: string; perCarton?: number; unitSale?: boolean }

/** Plusieurs articles d'un coup (articles inconnus d'une facture fournisseur), chacun validé dans le tableau. */
export async function quickProductsAction(items: Array<QuickProductInput & { rowKey: number }>) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canStock && !ctx.canPurchases) throw new Error("Droit insuffisant")
    if (!items.length) throw new Error("Aucun article à créer")
    if (items.length > 40) throw new Error("40 articles au plus d'un coup")
    const created: Array<{ rowKey: number; product: { id: string; name: string; vatBp: number; costMillimes: number; sku: string; unitsPerCarton: number } }> = []
    const errors: Array<{ rowKey: number; error: string }> = []
    for (const item of items) {
      const result = await quickProductAction(item)
      if (result.ok) created.push({ rowKey: item.rowKey, product: result.product })
      else errors.push({ rowKey: item.rowKey, error: "error" in result ? result.error : "Création impossible" })
    }
    return { ok: true as const, created, errors }
  } catch (error) {
    return fail(error)
  }
}

export async function quickProductAction(input: QuickProductInput) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canStock && !ctx.canPurchases) throw new Error("Droit insuffisant")
    const name = String(input.name || "").trim()
    if (name.length < 2) throw new Error("Nom de l'article obligatoire")
    const base = (String(input.sku || "").trim() || name.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, "-").slice(0, 16)).replace(/^-|-$/g, "")
    let sku = base || "ART"
    if (await prisma.opsProduct.findUnique({ where: { sku } })) sku = `${sku}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
    const product = await prisma.opsProduct.create({
      data: {
        name,
        sku,
        sellMillimes: Math.max(0, Math.round(Number(input.sell || 0) * 1000)),
        vatBp: [1900, 1300, 700, 0].includes(Number(input.vatBp)) ? Number(input.vatBp) : 1900,
        activity: isActivity(input.activity) ? (input.activity as OpsActivity) : "GROS",
        unitsPerCarton: Math.min(500, Math.max(1, Math.round(Number(input.perCarton) || 1))),
        // Au carton seulement, sauf si l'on a choisi d'autoriser la pièce.
        unitSale: Math.round(Number(input.perCarton) || 1) > 1 ? Boolean(input.unitSale) : true,
      },
      select: { id: true, name: true, vatBp: true, costMillimes: true, sku: true, unitsPerCarton: true },
    })
    revalidatePath("/ops/stock")
    revalidatePath("/ops/achats")
    return { ok: true as const, product }
  } catch (error) {
    return fail(error)
  }
}


/** Droit particulier : accorder ou retirer un droit à un compte, pour une période ou jusqu'à nouvel ordre. */
export async function addUserGrantAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canUsers) throw new Error("Droit insuffisant")
    const userId = String(formData.get("userId") || "")
    const key = String(formData.get("key") || "")
    const effect = formData.get("effect") === "DENY" ? "DENY" : "GRANT"
    const { OPS_PERMISSIONS } = await import("@/lib/ops/permission-catalog")
    if (!OPS_PERMISSIONS.some((item) => item.key === key)) throw new Error("Droit inconnu")
    const { assertCanGive, assertCanManage } = await import("@/lib/ops/escalation")
    await assertCanManage(ctx, userId)
    assertCanGive(ctx, [key])
    if (userId === ctx.userId && effect === "GRANT") throw new Error("On ne s’accorde pas un droit à soi-même")
    const until = String(formData.get("until") || "")
    const expiresAt = until ? new Date(`${until}T23:59:59`) : null
    if (expiresAt && expiresAt.getTime() < Date.now()) throw new Error("La date de fin est passée")
    const reason = String(formData.get("reason") || "").trim().slice(0, 191)
    if (!reason) throw new Error("Indiquez le motif (il reste dans le journal)")
    await prisma.opsUserGrant.create({ data: { userId, key, effect, expiresAt, reason, grantedByUserId: ctx.userId } })
    const { audit } = await import("@/lib/ops/grants")
    await audit(ctx.userId, effect === "DENY" ? "DROIT_RETIRE" : "DROIT_ACCORDE", userId, { droit: key, jusquau: until || null, motif: reason })
    revalidatePath("/ops/utilisateurs")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

export async function removeUserGrantAction(formData: FormData) {
  try {
    const ctx = await getOpsContext()
    if (!ctx.canUsers) throw new Error("Droit insuffisant")
    const grant = await prisma.opsUserGrant.findUnique({ where: { id: String(formData.get("id") || "") } })
    if (!grant) throw new Error("Droit particulier introuvable")
    const { assertCanGive, assertCanManage } = await import("@/lib/ops/escalation")
    await assertCanManage(ctx, grant.userId)
    assertCanGive(ctx, [grant.key])
    // On termine le droit (il reste visible dans l'historique) plutôt que de l'effacer.
    await prisma.opsUserGrant.update({ where: { id: grant.id }, data: { expiresAt: new Date() } })
    const { audit } = await import("@/lib/ops/grants")
    await audit(ctx.userId, "DROIT_PARTICULIER_FIN", grant.userId, { droit: grant.key, effet: grant.effect })
    revalidatePath("/ops/utilisateurs")
    return { ok: true as const }
  } catch (error) {
    return fail(error)
  }
}

/** Facture fournisseur reprenant un ou plusieurs bons de réception (une par fournisseur). */
export async function invoiceReceptionsAction(formData: FormData) {
  try {
    const { invoiceReceptions } = await import("@/lib/ops/receptions")
    const ids = formData.getAll("brId").map(String).filter(Boolean)
    const due = String(formData.get("dueDate") || "")
    const invoice = await invoiceReceptions({
      receptionIds: ids,
      invoiceRef: String(formData.get("invoiceRef") || "") || null,
      rasCode: String(formData.get("rasCode") || "") || null,
      timbre: formData.get("timbre") === "1",
      dueDate: due ? new Date(`${due}T12:00:00Z`) : null,
      note: String(formData.get("note") || "") || null,
      // Prix HT facturés différents des bons : price_<ligne> en millimes.
      prices: Object.fromEntries(
        [...formData.entries()]
          .filter(([key]) => key.startsWith("price_"))
          .map(([key, value]) => [key.slice(6), Math.round(Number(value))] as const)
          .filter(([, value]) => Number.isFinite(value) && value >= 0),
      ),
    })
    revalidatePath("/ops/achats")
    revalidatePath("/ops/echeances")
    return { ok: true as const, number: invoice.number }
  } catch (error) {
    return fail(error)
  }
}
