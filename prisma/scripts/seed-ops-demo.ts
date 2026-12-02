/**
 * Données de démonstration pour essayer tous les volets du module Opérations :
 * articles (cartons / pièces), fournisseurs (RIB), dépôt, magasin, 3 voitures et leurs vendeurs, secteurs,
 * 90 clients (épiceries, superettes, grossistes…), 6 mois d'achats et de ventes (ticket, BL, facture,
 * espèces / traite / chèque / crédit), échéanciers, tournées et visites, bons de sortie et arrêtés,
 * transferts, versements des vendeurs, salaires, objectifs — avec des anomalies volontaires
 * (manquants, ventes sous le coût, BL non facturés, traites échues, plafonds dépassés…).
 *
 * Tout est marqué : identifiants « demo- », numéros « DEMO- », noms « [TEST] ».
 *   npx tsx prisma/scripts/seed-ops-demo.ts          → (re)crée les données de test
 *   npx tsx prisma/scripts/seed-ops-demo.ts --purge  → supprime toutes les données de test
 *   npx tsx prisma/scripts/seed-ops-demo.ts --vans   → recharge seulement les voitures de test
 *   npx tsx prisma/scripts/seed-ops-demo.ts --finish → reprend après une coupure (tournées, bons, transferts, objectifs)
 */
import { PrismaClient, type OpsActivity, type OpsDocKind, type OpsPayMethod } from "@prisma/client"

const prisma = new PrismaClient()
const DAY = 86_400_000
const NOW = Date.now()

// Hasard reproductible : les mêmes données à chaque lancement.
let seed = 20261126
const rand = () => {
  seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648
  return seed / 2_147_483_648
}
const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)]
const between = (min: number, max: number) => Math.floor(min + rand() * (max - min + 1))
const at = (daysAgo: number, hour = 9) => {
  const date = new Date(NOW - daysAgo * DAY)
  date.setHours(hour, between(0, 59), 0, 0)
  return date
}
const month = (date: Date) => date.toISOString().slice(0, 7)
/** La base peut couper une longue connexion : on réessaie l'écriture. */
async function retry<T>(run: () => Promise<T>, attempts = 4): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await run()
    } catch (error) {
      if (attempt >= attempts) throw error
      await new Promise((resolve) => setTimeout(resolve, 1500 * attempt))
    }
  }
}

async function purge() {
  const docs = await prisma.opsDocument.findMany({ where: { number: { startsWith: "DEMO-" } }, select: { id: true } })
  const docIds = docs.map((doc) => doc.id)
  await prisma.opsLedgerLine.deleteMany({ where: { OR: [{ ref: { startsWith: "DEMO" } }, { documentId: { in: docIds } }] } })
  await prisma.opsDocument.deleteMany({ where: { id: { in: docIds } } })
  await prisma.opsStockMove.deleteMany({ where: { OR: [{ productId: { startsWith: "demo-" } }, { locationId: { startsWith: "demo-" } }] } })
  await prisma.opsTransfer.deleteMany({ where: { number: { startsWith: "DEMO-" } } })
  await prisma.opsSortie.deleteMany({ where: { number: { startsWith: "DEMO-" } } })
  await prisma.opsTour.deleteMany({ where: { id: { startsWith: "demo-" } } })
  await prisma.opsPurchase.deleteMany({ where: { number: { startsWith: "DEMO-" } } })
  await prisma.opsCashMove.deleteMany({ where: { reference: { startsWith: "DEMO" } } })
  await prisma.opsObjective.deleteMany({ where: { note: "DEMO" } })
  await prisma.opsStock.deleteMany({ where: { OR: [{ productId: { startsWith: "demo-" } }, { locationId: { startsWith: "demo-" } }] } })
  await prisma.opsCustomer.deleteMany({ where: { id: { startsWith: "demo-" } } })
  await prisma.opsProduct.deleteMany({ where: { id: { startsWith: "demo-" } } })
  await prisma.opsSupplier.deleteMany({ where: { id: { startsWith: "demo-" } } })
  await prisma.opsSellerZone.deleteMany({ where: { zoneId: { startsWith: "demo-" } } })
  await prisma.opsZone.deleteMany({ where: { id: { startsWith: "demo-" } } })
  await prisma.opsDayVan.deleteMany({ where: { locationId: { startsWith: "demo-" } } })
  await prisma.opsUserLocation.deleteMany({ where: { locationId: { startsWith: "demo-" } } })
  await prisma.opsLocation.deleteMany({ where: { id: { startsWith: "demo-" } } })
  await prisma.user.deleteMany({ where: { id: { startsWith: "demo-" } } })
  console.log("Données de test supprimées.")
}

const PRODUCTS: Array<{ sku: string; name: string; per: number; cost: number; sell: number; vat: number; activity: OpsActivity; pace: number; supplier: number }> = [
  { sku: "EAU15", name: "Eau minérale 1,5 L", per: 6, cost: 3600, sell: 4300, vat: 700, activity: "GROS", pace: 9, supplier: 0 },
  { sku: "EAU05", name: "Eau minérale 0,5 L", per: 12, cost: 4200, sell: 5100, vat: 700, activity: "GROS", pace: 6, supplier: 0 },
  { sku: "LAIT1", name: "Lait demi-écrémé 1 L", per: 6, cost: 7200, sell: 8100, vat: 700, activity: "GROS", pace: 10, supplier: 1 },
  { sku: "YAO", name: "Yaourt nature (x24)", per: 24, cost: 7800, sell: 9400, vat: 1900, activity: "GROS", pace: 5, supplier: 1 },
  { sku: "BEU", name: "Beurre 200 g", per: 20, cost: 46000, sell: 52000, vat: 1900, activity: "GROS", pace: 2, supplier: 1 },
  { sku: "BISC", name: "Biscuits chocolat 70 g", per: 24, cost: 9600, sell: 12000, vat: 1900, activity: "GROS", pace: 7, supplier: 2 },
  { sku: "GAUF", name: "Gaufrettes vanille", per: 30, cost: 10500, sell: 13500, vat: 1900, activity: "GROS", pace: 4, supplier: 2 },
  { sku: "CHIPS", name: "Chips nature 45 g", per: 30, cost: 12000, sell: 15000, vat: 1900, activity: "GROS", pace: 5, supplier: 2 },
  { sku: "HUIL1", name: "Huile végétale 1 L", per: 12, cost: 30000, sell: 33600, vat: 700, activity: "GROS", pace: 4, supplier: 3 },
  { sku: "PATE", name: "Pâtes spaghetti 500 g", per: 20, cost: 16000, sell: 18800, vat: 700, activity: "GROS", pace: 6, supplier: 3 },
  { sku: "COUS", name: "Couscous moyen 1 kg", per: 10, cost: 11000, sell: 12900, vat: 700, activity: "GROS", pace: 5, supplier: 3 },
  { sku: "TOMA", name: "Concentré de tomate 400 g", per: 24, cost: 33600, sell: 38400, vat: 700, activity: "GROS", pace: 4, supplier: 3 },
  { sku: "CAFE", name: "Café moulu 250 g", per: 20, cost: 70000, sell: 82000, vat: 1900, activity: "GROS", pace: 2, supplier: 2 },
  { sku: "THE", name: "Thé vert 100 g", per: 40, cost: 56000, sell: 66000, vat: 1900, activity: "GROS", pace: 1, supplier: 2 },
  { sku: "SUCR", name: "Sucre 1 kg", per: 10, cost: 9500, sell: 10500, vat: 0, activity: "GROS", pace: 6, supplier: 3 },
  { sku: "LESS", name: "Lessive poudre 1 kg", per: 12, cost: 36000, sell: 43200, vat: 1900, activity: "GROS_AUTRES", pace: 3, supplier: 4 },
  { sku: "JAV", name: "Eau de Javel 1 L", per: 12, cost: 10800, sell: 14400, vat: 1900, activity: "GROS_AUTRES", pace: 3, supplier: 4 },
  { sku: "VAIS", name: "Liquide vaisselle 750 ml", per: 12, cost: 21600, sell: 27600, vat: 1900, activity: "GROS_AUTRES", pace: 3, supplier: 4 },
  { sku: "SAVO", name: "Savon de toilette (x48)", per: 48, cost: 33600, sell: 43200, vat: 1900, activity: "GROS_AUTRES", pace: 1, supplier: 4 },
  { sku: "PAPI", name: "Papier toilette (x12)", per: 8, cost: 40000, sell: 48000, vat: 1900, activity: "GROS_AUTRES", pace: 2, supplier: 4 },
  { sku: "SODA", name: "Boisson gazeuse 1 L", per: 6, cost: 6600, sell: 8400, vat: 1900, activity: "GROS", pace: 7, supplier: 0 },
  { sku: "JUS", name: "Jus d'orange 1 L", per: 6, cost: 9000, sell: 11400, vat: 1900, activity: "GROS", pace: 3, supplier: 0 },
  { sku: "CONF", name: "Confiture fraise 370 g", per: 12, cost: 30000, sell: 36000, vat: 1900, activity: "GROS", pace: 1, supplier: 3 },
  // Article dormant (stock sans ventes) pour les alertes.
  { sku: "DATT", name: "Pâte de dattes 1 kg", per: 10, cost: 45000, sell: 52000, vat: 700, activity: "GROS", pace: 0, supplier: 3 },
]

const SUPPLIERS = [
  { name: "Société des Eaux du Sud", bank: "BIAT", rib: "08006000123456789012", days: 30 },
  { name: "Laiterie Centrale", bank: "STB — Société Tunisienne de Banque", rib: "10012000987654321098", days: 15 },
  { name: "Biscuiterie Méditerranée", bank: "Attijari Bank", rib: "04034000555566667777", days: 45 },
  { name: "Grande Épicerie Distribution", bank: "Amen Bank", rib: "07020000111122223333", days: 30 },
  { name: "Hygiène Plus SARL", bank: "BNA — Banque Nationale Agricole", rib: "03015000444455556666", days: 60 },
]

const PLACES = [
  { gov: "Gafsa", del: "Gafsa Sud", lat: 34.425, lng: 8.784 },
  { gov: "Gafsa", del: "Gafsa Nord", lat: 34.44, lng: 8.79 },
  { gov: "Gafsa", del: "Métlaoui", lat: 34.32, lng: 8.4 },
  { gov: "Tozeur", del: "Tozeur", lat: 33.92, lng: 8.133 },
  { gov: "Tozeur", del: "Nefta", lat: 33.873, lng: 7.877 },
  { gov: "Kébili", del: "Kébili Nord", lat: 33.704, lng: 8.969 },
]
const TYPES = ["EPICERIE", "EPICERIE", "EPICERIE", "EPICERIE", "SUPERETTE", "SUPERETTE", "GROSSISTE", "DEMI_GROS", "CAFE", "PATISSERIE", "KIOSQUE"] as const
const NAMES = ["Ben Salah", "Trabelsi", "Jlassi", "Gharbi", "Mejri", "Hammami", "Ayari", "Saidi", "Khelifi", "Dridi", "Mansouri", "Ferchichi", "Bouazizi", "Nasri", "Chebbi", "Riahi", "Zouari", "Hamdi"]

/** Recharge les 3 voitures de test (5 à 17 cartons par article, quelques ruptures). */
async function refillVans() {
  let count = 0
  for (const [index, product] of PRODUCTS.entries()) {
    for (let s = 1; s <= 3; s += 1) {
      const onHand = product.pace > 0 && (index + s) % 7 !== 0 ? product.per * between(5, 17) : 0
      await prisma.opsStock.upsert({
        where: { productId_locationId: { productId: `demo-p-${index + 1}`, locationId: `demo-van-${s}` } },
        update: { onHand },
        create: { productId: `demo-p-${index + 1}`, locationId: `demo-van-${s}`, onHand, reserved: 0 },
      })
      count += 1
    }
  }
  console.log(`Voitures de test rechargées (${count} lignes de stock).`)
}

async function main() {
  if (process.argv.includes("--purge")) return purge()
  if (process.argv.includes("--vans")) return refillVans()
  if (process.argv.includes("--finish")) return finishDemo()
  await purge()

  /* ---------- Vendeurs, lieux, secteurs ---------- */
  const sellers = ["Sami", "Walid", "Hichem"].map((first, index) => ({ id: `demo-seller-${index + 1}`, name: `[TEST] ${first} (vendeur ${index + 1})`, email: `demo-vendeur-${index + 1}@example.invalid` }))
  for (const seller of sellers) await prisma.user.create({ data: { id: seller.id, email: seller.email, name: seller.name, role: "AGENT" } })
  await prisma.opsLocation.createMany({
    data: [
      { id: "demo-depot", name: "[TEST] Dépôt central Gafsa", kind: "DEPOT", lat: 34.43, lng: 8.78 },
      { id: "demo-shop", name: "[TEST] Magasin Tozeur", kind: "SHOP", lat: 33.92, lng: 8.13 },
      ...sellers.map((seller, index) => ({ id: `demo-van-${index + 1}`, name: `[TEST] Voiture ${index + 1}`, kind: "VAN" as const, sellerUserId: seller.id, plate: `${200 + index} TU ${1000 + index}` })),
    ],
  })
  const zones = PLACES.map((place, index) => ({ id: `demo-zone-${index + 1}`, name: `Secteur ${place.del}`, city: place.del, governorate: place.gov, delegation: place.del }))
  await prisma.opsZone.createMany({ data: zones })
  await prisma.opsSellerZone.createMany({ data: zones.map((zone, index) => ({ userId: sellers[index % 3].id, zoneId: zone.id })) }).catch(() => undefined)

  /* ---------- Articles et fournisseurs ---------- */
  await prisma.opsSupplier.createMany({
    data: SUPPLIERS.map((supplier, index) => ({
      id: `demo-sup-${index + 1}`,
      name: `[TEST] ${supplier.name}`,
      taxId: `${1500000 + index * 1111}/A/A/M/000`,
      governorate: "Tunis",
      paymentDays: supplier.days,
      bankName: supplier.bank,
      rib: supplier.rib,
      iban: `TN59${supplier.rib}`,
      rating: between(2, 5),
    })),
  })
  await prisma.opsProduct.createMany({
    data: PRODUCTS.map((product, index) => ({
      id: `demo-p-${index + 1}`,
      sku: `DEMO-${product.sku}`,
      barcode: `619${String(9_000_000_000 + index).padStart(10, "0")}`,
      name: `[TEST] ${product.name}`,
      activity: product.activity,
      vatBp: product.vat,
      sellMillimes: product.sell,
      semiMillimes: Math.round(product.sell * 0.97),
      costMillimes: product.cost,
      unitsPerCarton: product.per,
    })),
  })
  const productIds = PRODUCTS.map((_, index) => `demo-p-${index + 1}`)

  /* ---------- Clients ---------- */
  const customers = Array.from({ length: 90 }, (_, index) => {
    const place = PLACES[index % PLACES.length]
    const type = pick(TYPES)
    const seller = sellers[index % 3]
    const label = type === "SUPERETTE" ? "Superette" : type === "GROSSISTE" ? "Grossiste" : type === "DEMI_GROS" ? "Dépôt" : type === "CAFE" ? "Café" : type === "PATISSERIE" ? "Pâtisserie" : type === "KIOSQUE" ? "Kiosque" : "Épicerie"
    return {
      id: `demo-c-${index + 1}`,
      name: `[TEST] ${label} ${pick(NAMES)} ${index + 1}`,
      category: type,
      lastName: `${pick(["Mohamed", "Ali", "Ahmed", "Nabil", "Karim", "Mounir"])} ${pick(NAMES)}`,
      phone: `9${between(1000000, 9999999)}`,
      governorate: place.gov,
      delegation: place.del,
      city: place.del,
      zoneId: zones[index % PLACES.length].id,
      lat: place.lat + (rand() - 0.5) * 0.04,
      lng: place.lng + (rand() - 0.5) * 0.04,
      sellerUserId: seller.id,
      visitEveryDays: type === "GROSSISTE" || type === "SUPERETTE" ? 7 : pick([7, 7, 14]),
      paymentDays: type === "GROSSISTE" ? 30 : 7,
      creditLimitMillimes: type === "GROSSISTE" ? 3_000_000 : type === "SUPERETTE" ? 1_000_000 : 300_000,
      taxId: type === "GROSSISTE" || type === "SUPERETTE" || type === "DEMI_GROS" ? `${1600000 + index}/B/A/M/000` : null,
      openedByUserId: seller.id,
      openedAt: at(between(20, 400)),
      profileStatus: index % 11 === 0 ? "A_COMPLETER" : "COMPLET",
    }
  })
  await prisma.opsCustomer.createMany({ data: customers })

  /* ---------- Achats (6 mois) ---------- */
  let purchaseNo = 0
  const bought = new Map<string, number>()
  for (let week = 26; week >= 0; week -= 1) {
    for (let supplierIndex = 0; supplierIndex < SUPPLIERS.length; supplierIndex += 1) {
      if (week % (supplierIndex === 4 ? 4 : 2) !== supplierIndex % 2) continue
      const created = at(week * 7 + between(0, 4), 10)
      const items = PRODUCTS.map((product, index) => ({ product, index })).filter(({ product }) => product.supplier === supplierIndex && (product.pace > 0 || week === 20))
      // Hausse de prix progressive chez la biscuiterie (alerte fournisseur).
      const drift = supplierIndex === 2 ? 1 + (26 - week) * 0.006 : 1
      const lines = items.map(({ product, index }) => {
        const cartons = Math.max(2, Math.round(product.pace * 2.2 * (0.8 + rand() * 0.4))) + (product.pace === 0 ? 30 : 0)
        const landed = Math.round(product.cost * drift)
        bought.set(productIds[index], (bought.get(productIds[index]) ?? 0) + cartons * product.per)
        return { productId: productIds[index], qty: cartons, packSize: product.per, unitForeignMilli: landed, vatBp: product.vat, landedUnitMillimes: landed }
      })
      if (!lines.length) continue
      const ht = lines.reduce((sum, line) => sum + line.qty * line.landedUnitMillimes, 0)
      const vat = lines.reduce((sum, line) => sum + Math.round((line.qty * line.landedUnitMillimes * line.vatBp) / 10_000), 0)
      const debt = ht + vat + 1000
      const due = new Date(created.getTime() + SUPPLIERS[supplierIndex].days * DAY)
      const paid = due.getTime() < NOW - 10 * DAY || (week > 8 && rand() < 0.9) ? debt : week > 3 && rand() < 0.4 ? Math.round(debt / 2) : 0
      purchaseNo += 1
      const purchase = await prisma.opsPurchase.create({
        data: {
          number: `DEMO-AC-${String(purchaseNo).padStart(4, "0")}`,
          supplierId: `demo-sup-${supplierIndex + 1}`,
          fxMillimesPerUnit: 1000,
          landedMillimes: ht,
          htMillimes: ht,
          vatMillimes: vat,
          timbreMillimes: 1000,
          docKind: "FACTURE",
          invoiceRef: `F${between(1000, 9999)}`,
          dueDate: due,
          paidMillimes: paid,
          rasBp: 0,
          status: paid >= debt ? "PAID" : paid > 0 ? "PARTIAL" : "OPEN",
          createdAt: created,
          lines: { create: lines },
        },
      })
      if (supplierIndex === 3 && week < 6) {
        await prisma.opsPurchaseDue.createMany({
          data: [
            { purchaseId: purchase.id, dueDate: new Date(created.getTime() + 30 * DAY), amountMillimes: Math.round(debt / 2), method: "TRAITE" },
            { purchaseId: purchase.id, dueDate: new Date(created.getTime() + 60 * DAY), amountMillimes: debt - Math.round(debt / 2), method: "TRAITE" },
          ],
        })
      }
      if (paid > 0) {
        await prisma.opsSupplierPayment.create({ data: { purchaseId: purchase.id, amountMillimes: paid, method: "TRANSFER", createdBy: "demo-seller-1", paidAt: new Date(Math.min(NOW, due.getTime())) } })
        await prisma.opsLedgerLine.create({ data: { month: month(due), account: "532", label: "Règlement fournisseur (test)", debitMillimes: 0, creditMillimes: paid, ref: "DEMO", createdAt: new Date(Math.min(NOW, due.getTime())) } })
      }
    }
  }

  /* ---------- Ventes (6 mois) ---------- */
  const sold = new Map<string, number>()
  let docNo = 0
  const docRows: Array<Parameters<typeof prisma.opsDocument.create>[0]["data"]> = []
  const ledgerRows: Array<{ month: string; account: string; label: string; debitMillimes: number; creditMillimes: number; ref: string; createdAt: Date }> = []
  const cashBySellerDay = new Map<string, number>()
  for (let daysAgo = 182; daysAgo >= 0; daysAgo -= 1) {
    const day = at(daysAgo)
    if (day.getDay() === 0) continue
    for (let s = 0; s < 3; s += 1) {
      // Le vendeur 3 baisse depuis 2 mois (alerte vendeur).
      const visits = s === 2 && daysAgo < 60 ? between(3, 6) : between(6, 10)
      for (let v = 0; v < visits; v += 1) {
        const customer = customers[(s + 3 * between(0, 29)) % customers.length]
        if (customer.sellerUserId !== sellers[s].id) continue
        // Deux clients n'achètent plus depuis 50 jours (à relancer).
        if ((customer.id === "demo-c-4" || customer.id === "demo-c-10") && daysAgo < 50) continue
        const created = at(daysAgo, between(8, 17))
        const kind: OpsDocKind = customer.category === "GROSSISTE" || customer.category === "SUPERETTE" ? (rand() < 0.5 ? "INVOICE" : "DELIVERY") : rand() < 0.7 ? "TICKET" : "DELIVERY"
        const lines = Array.from({ length: between(2, 6) }, () => between(0, PRODUCTS.length - 2))
          .filter((index, position, all) => all.indexOf(index) === position && PRODUCTS[index].pace > 0)
          .map((index) => {
            const product = PRODUCTS[index]
            const unit = product.per >= 12 && rand() < 0.25 ? "UNIT" : "CARTON"
            const qty = unit === "UNIT" ? between(2, product.per - 1) : Math.max(1, Math.round((product.pace / 3) * (customer.category === "GROSSISTE" ? 4 : 1) * (0.5 + rand())))
            const packSize = unit === "UNIT" ? 1 : product.per
            const list = unit === "UNIT" ? Math.round(product.sell / product.per) : product.sell
            // Vendeur 2 : remises fortes et quelques ventes sous le coût (alerte prix).
            const price = s === 1 && rand() < 0.12 ? Math.round(list * 0.8) : list
            const cost = unit === "UNIT" ? Math.round(product.cost / product.per) : product.cost
            sold.set(productIds[index], (sold.get(productIds[index]) ?? 0) + qty * packSize)
            return { productId: productIds[index], label: `[TEST] ${product.name}`, qty, packSize, unitHtMillimes: price, vatBp: product.vat, costMillimes: cost }
          })
        if (!lines.length) continue
        const ht = lines.reduce((sum, line) => sum + line.qty * line.unitHtMillimes, 0)
        const vat = lines.reduce((sum, line) => sum + Math.round((line.qty * line.unitHtMillimes * line.vatBp) / 10_000), 0)
        const timbre = kind === "DELIVERY" ? 0 : 1000
        const total = ht + vat + timbre
        const method: OpsPayMethod = customer.category === "GROSSISTE" ? pick(["TRAITE", "CHECK", "CASH"] as const) : rand() < 0.8 ? "CASH" : "CREDIT"
        const cash = method === "CASH" ? total : rand() < 0.3 ? Math.round(total * 0.3) : 0
        const dueDate = method === "TRAITE" || method === "CHECK" ? new Date(created.getTime() + between(20, 60) * DAY) : null
        // Les crédits anciens sont en grande partie réglés ; quelques-uns restent dus (créances échues).
        const settledLater = method !== "CASH" && (dueDate ? dueDate.getTime() < NOW - 5 * DAY && rand() < 0.85 : daysAgo > 30 && rand() < 0.8)
        const paid = settledLater ? total : cash
        docNo += 1
        const number = `DEMO-${kind === "INVOICE" ? "FA" : kind === "DELIVERY" ? "BL" : "TK"}-${String(docNo).padStart(5, "0")}`
        const cancelledDoc = s === 1 && daysAgo < 25 && rand() < 0.05
        docRows.push({
          id: `demo-d-${docNo}`,
          number,
          kind,
          activity: "GROS",
          status: cancelledDoc ? "CANCELLED" : paid >= total ? "PAID" : paid > 0 ? "PARTIAL" : "CONFIRMED",
          channel: "TERRAIN",
          customerId: customer.id,
          sellerUserId: sellers[s].id,
          locationId: `demo-van-${s + 1}`,
          htMillimes: ht,
          vatMillimes: vat,
          timbreMillimes: timbre,
          totalMillimes: total,
          paidMillimes: paid,
          createdAt: created,
          lines: { create: lines },
          payments: {
            create: [
              ...(cash > 0 ? [{ method: "CASH" as const, amountMillimes: cash, paidAt: created }] : []),
              ...(method !== "CASH" ? [{ method, amountMillimes: settledLater ? total - cash : 0, dueDate, paidAt: created }] : []),
            ],
          },
        })
        if (!cancelledDoc && cash > 0) {
          ledgerRows.push({ month: month(created), account: "5421", label: "Encaissement vendeur (test)", debitMillimes: cash, creditMillimes: 0, ref: "DEMO", createdAt: created })
          const key = `${sellers[s].id}|${daysAgo}`
          cashBySellerDay.set(key, (cashBySellerDay.get(key) ?? 0) + cash)
        }
        if (!cancelledDoc && settledLater && total - cash > 0) {
          const when = new Date(Math.min(NOW, (dueDate ?? new Date(created.getTime() + 20 * DAY)).getTime()))
          ledgerRows.push({ month: month(when), account: "532", label: "Encaissement client (test)", debitMillimes: total - cash, creditMillimes: 0, ref: "DEMO", createdAt: when })
        }
      }
    }
  }
  for (const row of docRows) await prisma.opsDocument.create({ data: row })
  // Factures tirées de BL (les BL récents restent non facturés : alerte facturation).
  const oldBl = await prisma.opsDocument.findMany({ where: { number: { startsWith: "DEMO-BL-" }, createdAt: { lt: new Date(NOW - 40 * DAY) }, customer: { taxId: { not: null } } }, include: { lines: true } })
  for (const bl of oldBl.filter((_, index) => index % 3 !== 0)) {
    docNo += 1
    await prisma.opsDocument.create({
      data: {
        number: `DEMO-FA-${String(docNo).padStart(5, "0")}`,
        kind: "INVOICE",
        activity: "GROS",
        status: bl.status,
        channel: "TERRAIN",
        customerId: bl.customerId,
        sellerUserId: bl.sellerUserId,
        locationId: bl.locationId,
        sourceDocumentId: bl.id,
        htMillimes: bl.htMillimes,
        vatMillimes: bl.vatMillimes,
        timbreMillimes: 1000,
        totalMillimes: bl.totalMillimes + 1000,
        paidMillimes: Math.min(bl.paidMillimes, bl.totalMillimes + 1000),
        createdAt: new Date(bl.createdAt.getTime() + 3 * DAY),
        note: `Facture du BL ${bl.number}`,
        lines: { create: bl.lines.map((line) => ({ productId: line.productId, label: line.label, qty: line.qty, packSize: line.packSize, unitHtMillimes: line.unitHtMillimes, vatBp: line.vatBp, costMillimes: line.costMillimes })) },
      },
    })
  }

  /* ---------- Versements des vendeurs, salaires ---------- */
  const cashMoves: Array<{ kind: string; amountMillimes: number; sellerUserId: string; createdBy: string; reference: string; createdAt: Date }> = []
  for (const [key, cash] of cashBySellerDay) {
    const [sellerId, daysAgo] = key.split("|")
    // Le vendeur 2 ne verse pas tout depuis 3 semaines (alerte caisse).
    const short = sellerId === "demo-seller-2" && Number(daysAgo) < 21 ? 0.7 : 1
    if (Number(daysAgo) < 1) continue
    const amount = Math.round(cash * short)
    const created = at(Number(daysAgo), 19)
    cashMoves.push({ kind: "REMITTANCE", amountMillimes: amount, sellerUserId: sellerId, createdBy: sellerId, reference: "DEMO", createdAt: created })
    ledgerRows.push({ month: month(created), account: "5421", label: "Versement vendeur (test)", debitMillimes: 0, creditMillimes: amount, ref: "DEMO", createdAt: created })
    ledgerRows.push({ month: month(created), account: "541", label: "Versement vendeur (test)", debitMillimes: amount, creditMillimes: 0, ref: "DEMO", createdAt: created })
    if (Number(daysAgo) % 7 === 0) {
      ledgerRows.push({ month: month(created), account: "541", label: "Dépôt en banque (test)", debitMillimes: 0, creditMillimes: Math.round(amount * 5), ref: "DEMO", createdAt: created })
      ledgerRows.push({ month: month(created), account: "532", label: "Dépôt en banque (test)", debitMillimes: Math.round(amount * 5), creditMillimes: 0, ref: "DEMO", createdAt: created })
    }
  }
  await prisma.opsCashMove.createMany({ data: cashMoves })
  for (let back = 6; back >= 1; back -= 1) {
    const paidAt = new Date(new Date(NOW).getFullYear(), new Date(NOW).getMonth() - back + 1, 0, 16)
    ledgerRows.push({ month: month(paidAt), account: "641", label: "Salaires (test)", debitMillimes: 4_800_000, creditMillimes: 0, ref: "DEMO", createdAt: paidAt })
    ledgerRows.push({ month: month(paidAt), account: "532", label: "Paiement des salaires (test)", debitMillimes: 0, creditMillimes: 4_800_000, ref: "DEMO", createdAt: paidAt })
  }
  ledgerRows.push({ month: month(at(183)), account: "532", label: "Solde bancaire d'ouverture (test)", debitMillimes: 25_000_000, creditMillimes: 0, ref: "DEMO", createdAt: at(183) })
  for (let index = 0; index < ledgerRows.length; index += 500) await prisma.opsLedgerLine.createMany({ data: ledgerRows.slice(index, index + 500) })

  /* ---------- Stock ---------- */
  const stockRows: Array<{ productId: string; locationId: string; onHand: number; reserved: number }> = []
  PRODUCTS.forEach((product, index) => {
    const id = productIds[index]
    const left = Math.max(0, (bought.get(id) ?? 0) - (sold.get(id) ?? 0))
    // Voitures bien chargées (5 à 14 cartons) ; quelques ruptures volontaires par voiture.
    const vans = product.pace > 0 ? product.per * between(5, 14) : 0
    // Huile : rupture proche (alerte achats). Eau 0,5 L : stock négatif volontaire.
    const depot = product.sku === "HUIL1" ? product.per * 2 : product.sku === "EAU05" ? -4 : Math.max(product.per * 10, left - 3 * vans)
    stockRows.push({ productId: id, locationId: "demo-depot", onHand: depot, reserved: 0 })
    stockRows.push({ productId: id, locationId: "demo-shop", onHand: product.per * between(0, 4), reserved: 0 })
    for (let s = 1; s <= 3; s += 1) stockRows.push({ productId: id, locationId: `demo-van-${s}`, onHand: (index + s) % 7 === 0 ? 0 : vans + product.per * between(0, 3), reserved: 0 })
  })
  await prisma.opsStock.createMany({ data: stockRows })

  await finishDemo()
  console.log(
    `Données de test créées : ${PRODUCTS.length} articles, ${SUPPLIERS.length} fournisseurs, ${customers.length} clients, ${purchaseNo} achats, ${docNo} ventes, 3 voitures.`,
  )
}


/** Tournées, bons de sortie, transferts, objectifs et voitures (reprise possible : --finish). */
async function finishDemo() {
  const sellers = await prisma.user.findMany({ where: { id: { startsWith: "demo-seller-" } }, select: { id: true, name: true }, orderBy: { id: "asc" } })
  const customers = await prisma.opsCustomer.findMany({ where: { id: { startsWith: "demo-c-" } }, select: { id: true, name: true, sellerUserId: true, lat: true, lng: true } })
  const productIds = PRODUCTS.map((_, index) => `demo-p-${index + 1}`)
  await prisma.opsTour.deleteMany({ where: { id: { startsWith: "demo-" } } })
  await prisma.opsSortie.deleteMany({ where: { number: { startsWith: "DEMO-" } } })
  await prisma.opsTransfer.deleteMany({ where: { number: { startsWith: "DEMO-" } } })
  await prisma.opsObjective.deleteMany({ where: { note: "DEMO" } })
  /* ---------- Tournées et visites (60 jours) ---------- */
  for (let daysAgo = 60; daysAgo >= 1; daysAgo -= 1) {
    const date = at(daysAgo, 7)
    if (date.getDay() === 0) continue
    for (let s = 0; s < 3; s += 1) {
      const tourId = `demo-tour-${s + 1}-${daysAgo}`
      const mine = customers.filter((customer) => customer.sellerUserId === sellers[s].id)
      const stops = Array.from({ length: between(6, 12) }, () => pick(mine)).filter((customer, index, all) => all.indexOf(customer) === index)
      await retry(() => prisma.opsTour.create({
        data: {
          id: tourId,
          name: `Tournée ${sellers[s].name.replace("[TEST] ", "")}`,
          sellerUserId: sellers[s].id,
          locationId: `demo-van-${s + 1}`,
          date,
          status: "DONE",
          startedAt: date,
          endedAt: at(daysAgo, 17),
          stops: {
            create: stops.map((customer, index) => {
              const outcome = s === 2 && daysAgo < 60 ? pick(["SALE", "NOSALE", "NOSALE", "CLOSED"] as const) : pick(["SALE", "SALE", "SALE", "NOSALE", "COLLECTION"] as const)
              return { customerId: customer.id, label: customer.name, lat: customer.lat ?? 34.42, lng: customer.lng ?? 8.78, sort: index, status: "VISITED", visitedAt: at(daysAgo, 8 + index), outcome }
            }),
          },
        },
      }))
    }
  }
  for (const customer of customers) {
    const last = await prisma.opsTourStop.findFirst({ where: { customerId: customer.id }, orderBy: { visitedAt: "desc" }, select: { visitedAt: true } })
    if (last?.visitedAt) await prisma.opsCustomer.update({ where: { id: customer.id }, data: { lastVisitAt: last.visitedAt } })
  }

  /* ---------- Bons de sortie et arrêtés ---------- */
  let sortieNo = 0
  for (let daysAgo = 20; daysAgo >= 0; daysAgo -= 1) {
    if (at(daysAgo).getDay() === 0) continue
    for (let s = 0; s < 3; s += 1) {
      sortieNo += 1
      const open = daysAgo === 0 || (s === 2 && daysAgo === 3)
      const items = productIds.filter((_, index) => PRODUCTS[index].pace >= 3).slice(0, 10)
      await prisma.opsSortie.create({
        data: {
          number: `DEMO-BS-${String(sortieNo).padStart(4, "0")}`,
          sellerUserId: sellers[s].id,
          vanId: `demo-van-${s + 1}`,
          depotId: "demo-depot",
          status: open ? "ISSUED" : "CLOSED",
          createdAt: at(daysAgo, 7),
          closedAt: open ? null : at(daysAgo, 18),
          lines: {
            create: items.map((productId) => {
              const per = PRODUCTS[productIds.indexOf(productId)].per
              const out = per * between(3, 8)
              const soldQty = Math.round(out * (0.5 + rand() * 0.4))
              const missing = !open && s === 1 && rand() < 0.15 ? between(1, per) : 0
              return { productId, openingQty: 0, qtyOut: out, qtySold: open ? 0 : soldQty, qtyBack: open ? 0 : out - soldQty - missing, qtyCounted: open ? null : out - soldQty - missing, qtyMissing: missing }
            }),
          },
        },
      })
    }
  }

  /* ---------- Transferts ---------- */
  await prisma.opsTransfer.create({
    data: {
      number: "DEMO-TR-0001",
      fromId: "demo-depot",
      toId: "demo-shop",
      status: "ECART",
      createdByUserId: "demo-seller-1",
      sentAt: at(6),
      receivedByUserId: "demo-seller-2",
      receivedAt: at(5),
      receiveNote: "2 cartons abîmés à l'arrivée (test)",
      lines: { create: [{ productId: productIds[0], qtySent: 60, qtyReceived: 48, costMillimes: PRODUCTS[0].cost }, { productId: productIds[5], qtySent: 96, qtyReceived: 96, costMillimes: PRODUCTS[5].cost }] },
    },
  })
  await prisma.opsTransfer.create({
    data: { number: "DEMO-TR-0002", fromId: "demo-depot", toId: "demo-shop", status: "SENT", createdByUserId: "demo-seller-1", sentAt: at(5), lines: { create: [{ productId: productIds[2], qtySent: 36, costMillimes: PRODUCTS[2].cost }] } },
  })
  await prisma.opsTransfer.create({
    data: { number: "DEMO-TR-0003", fromId: "demo-shop", toId: "demo-depot", status: "RECEIVED", createdByUserId: "demo-seller-2", sentAt: at(15), receivedByUserId: "demo-seller-1", receivedAt: at(14), lines: { create: [{ productId: productIds[8], qtySent: 24, qtyReceived: 24, costMillimes: PRODUCTS[8].cost }] } },
  })

  /* ---------- Objectifs du mois ---------- */
  const thisMonth = month(new Date(NOW))
  await prisma.opsObjective.createMany({
    data: sellers.flatMap((seller, index) => [
      { month: thisMonth, period: "MONTH", sellerUserId: seller.id, metric: "TURNOVER" as const, targetMillimes: [38_000_000, 32_000_000, 30_000_000][index], note: "DEMO" },
      { month: thisMonth, period: "MONTH", sellerUserId: seller.id, metric: "VISITS" as const, targetMillimes: 0, targetCount: 200, note: "DEMO" },
    ]),
  })

  await refillVans()
  console.log(`Tournées, ${sortieNo} bons de sortie, 3 transferts et objectifs créés.`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
