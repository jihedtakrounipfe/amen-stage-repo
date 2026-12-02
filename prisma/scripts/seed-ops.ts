import { PrismaClient } from "@prisma/client"
import { DEFAULT_BONUS, DEFAULT_PAYROLL } from "../../lib/ops/config"

const prisma = new PrismaClient()

/** Priorité métier : Sud-Ouest, puis autres gouvernorats pour extension. */
const GOVERNORATES = [
  // Sud-Ouest (cœur d’activité)
  { id: "gafsa", name: "Gafsa", region: "SUD_OUEST", lat: 34.425, lng: 8.7842 },
  { id: "tozeur", name: "Tozeur", region: "SUD_OUEST", lat: 33.9197, lng: 8.1335 },
  { id: "kebili", name: "Kébili", region: "SUD_OUEST", lat: 33.7044, lng: 8.969 },
  { id: "tataouine", name: "Tataouine", region: "SUD_OUEST", lat: 32.9297, lng: 10.4518 },
  { id: "medenine", name: "Médenine", region: "SUD", lat: 33.3549, lng: 10.5055 },
  { id: "gabes", name: "Gabès", region: "SUD", lat: 33.8815, lng: 10.0982 },
  { id: "kasserine", name: "Kasserine", region: "CENTRE_OUEST", lat: 35.1676, lng: 8.8365 },
  { id: "sidi-bouzid", name: "Sidi Bouzid", region: "CENTRE_OUEST", lat: 35.0382, lng: 9.4849 },
  // Autres gouvernorats (extension)
  { id: "tunis", name: "Tunis", region: "NORD", lat: 36.8065, lng: 10.1815 },
  { id: "ariana", name: "Ariana", region: "NORD", lat: 36.8625, lng: 10.1956 },
  { id: "ben-arous", name: "Ben Arous", region: "NORD", lat: 36.7533, lng: 10.2189 },
  { id: "manouba", name: "Manouba", region: "NORD", lat: 36.8081, lng: 10.0972 },
  { id: "nabeul", name: "Nabeul", region: "NORD_EST", lat: 36.4561, lng: 10.7376 },
  { id: "bizerte", name: "Bizerte", region: "NORD", lat: 37.2744, lng: 9.8739 },
  { id: "beja", name: "Béja", region: "NORD_OUEST", lat: 36.7256, lng: 9.1817 },
  { id: "jendouba", name: "Jendouba", region: "NORD_OUEST", lat: 36.5011, lng: 8.7803 },
  { id: "le-kef", name: "Le Kef", region: "NORD_OUEST", lat: 36.1742, lng: 8.7049 },
  { id: "siliana", name: "Siliana", region: "NORD_OUEST", lat: 36.085, lng: 9.3708 },
  { id: "zaghouan", name: "Zaghouan", region: "NORD", lat: 36.4029, lng: 10.1429 },
  { id: "sousse", name: "Sousse", region: "CENTRE_EST", lat: 35.8256, lng: 10.6411 },
  { id: "monastir", name: "Monastir", region: "CENTRE_EST", lat: 35.7771, lng: 10.8262 },
  { id: "mahdia", name: "Mahdia", region: "CENTRE_EST", lat: 35.5047, lng: 11.0622 },
  { id: "kairouan", name: "Kairouan", region: "CENTRE", lat: 35.6781, lng: 10.0963 },
  { id: "sfax", name: "Sfax", region: "CENTRE_EST", lat: 34.7398, lng: 10.76 },
] as const

type Category = "DETAILLANT" | "GROSSISTE" | "SOCIETE" | "PARTICULIER"

const SOUTHWEST_CLIENTS: Array<{
  id: string
  name: string
  governorateId: string
  category: Category
  phone: string
  taxId?: string
  address: string
  latOffset?: number
  lngOffset?: number
}> = [
  { id: "ops-cli-gafsa-det-1", name: "Épicerie El Amel Gafsa", governorateId: "gafsa", category: "DETAILLANT", phone: "76200001", address: "Av. Habib Bourguiba, Gafsa" },
  { id: "ops-cli-gafsa-det-2", name: "Supérette Oasis Gafsa", governorateId: "gafsa", category: "DETAILLANT", phone: "76200002", address: "Cité Ennour, Gafsa", latOffset: 0.02, lngOffset: 0.01 },
  { id: "ops-cli-gafsa-gros", name: "Grossiste Phosphate Commerce", governorateId: "gafsa", category: "GROSSISTE", phone: "76210000", address: "Zone industrielle Gafsa", taxId: "0001001/A/A/M/000", latOffset: -0.015, lngOffset: 0.02 },
  { id: "ops-cli-gafsa-ste", name: "Société Sud Fournitures", governorateId: "gafsa", category: "SOCIETE", phone: "76220000", address: "Route de Tozeur, Gafsa", taxId: "0001002/B/A/M/000", latOffset: 0.01, lngOffset: -0.02 },
  { id: "ops-cli-tozeur-det", name: "Détaillant Palmier Tozeur", governorateId: "tozeur", category: "DETAILLANT", phone: "76300001", address: "Av. Farhat Hached, Tozeur" },
  { id: "ops-cli-tozeur-gros", name: "Grossiste Sahara Tozeur", governorateId: "tozeur", category: "GROSSISTE", phone: "76310000", address: "Route de Nefta", taxId: "0002001/A/A/M/000", latOffset: 0.015 },
  { id: "ops-cli-tozeur-ste", name: "Hôtel & Spa Oasis SARL", governorateId: "tozeur", category: "SOCIETE", phone: "76320000", address: "Zone touristique Tozeur", taxId: "0002002/C/A/M/000", latOffset: -0.01, lngOffset: 0.015 },
  { id: "ops-cli-kebili-det", name: "Épicerie Douz Centre", governorateId: "kebili", category: "DETAILLANT", phone: "75400001", address: "Douz, Kébili", latOffset: -0.12, lngOffset: 0.08 },
  { id: "ops-cli-kebili-gros", name: "Grossiste Dattes Kébili", governorateId: "kebili", category: "GROSSISTE", phone: "75410000", address: "Kébili ville", taxId: "0003001/A/A/M/000" },
  { id: "ops-cli-tataouine-det", name: "Détaillant Ksour Tataouine", governorateId: "tataouine", category: "DETAILLANT", phone: "75600001", address: "Centre Tataouine" },
  { id: "ops-cli-tataouine-gros", name: "Grossiste Sud Extrême", governorateId: "tataouine", category: "GROSSISTE", phone: "75610000", address: "Route de Remada", taxId: "0004001/A/A/M/000", latOffset: -0.02 },
  { id: "ops-cli-medenine-det", name: "Supérette Médenine Medina", governorateId: "medenine", category: "DETAILLANT", phone: "75500001", address: "Médenine centre" },
  { id: "ops-cli-medenine-ste", name: "Société Jerba Logistique", governorateId: "medenine", category: "SOCIETE", phone: "75520000", address: "Houmt Souk / Médenine", taxId: "0005001/B/A/M/000", latOffset: 0.4, lngOffset: 0.3 },
  { id: "ops-cli-gabes-gros", name: "Grossiste Gabès Port", governorateId: "gabes", category: "GROSSISTE", phone: "75210000", address: "Zone portuaire Gabès", taxId: "0006001/A/A/M/000" },
  { id: "ops-cli-gabes-det", name: "Détaillant Chenini Gabès", governorateId: "gabes", category: "DETAILLANT", phone: "75200001", address: "Gabès ville", latOffset: 0.01 },
  { id: "ops-cli-kasserine-det", name: "Épicerie Kasserine Est", governorateId: "kasserine", category: "DETAILLANT", phone: "77400001", address: "Kasserine" },
  { id: "ops-cli-kasserine-gros", name: "Grossiste Centre-Ouest", governorateId: "kasserine", category: "GROSSISTE", phone: "77410000", address: "Route de Gafsa", taxId: "0007001/A/A/M/000", latOffset: -0.02 },
  { id: "ops-cli-sbz-det", name: "Détaillant Sidi Bouzid", governorateId: "sidi-bouzid", category: "DETAILLANT", phone: "76600001", address: "Sidi Bouzid centre" },
]

const OTHER_CLIENTS: Array<{
  id: string
  name: string
  governorateId: string
  category: Category
  phone: string
  taxId?: string
  address: string
}> = [
  { id: "ops-cli-tunis-det", name: "Détaillant Bab Souika", governorateId: "tunis", category: "DETAILLANT", phone: "71200001", address: "Tunis médina" },
  { id: "ops-cli-ariana-gros", name: "Grossiste Ariana Ville", governorateId: "ariana", category: "GROSSISTE", phone: "71210000", address: "Ariana", taxId: "0010001/A/A/M/000" },
  { id: "ops-cli-sfax-ste", name: "Société cliente Sfax", governorateId: "sfax", category: "SOCIETE", phone: "74220000", address: "Sfax centre", taxId: "1234567/A/A/M/000" },
  { id: "ops-cli-sousse-det", name: "Détaillant Sousse Corniche", governorateId: "sousse", category: "DETAILLANT", phone: "73200001", address: "Sousse" },
  { id: "ops-cli-kairouan-gros", name: "Grossiste Kairouan", governorateId: "kairouan", category: "GROSSISTE", phone: "77210000", address: "Kairouan", taxId: "0011001/A/A/M/000" },
  { id: "ops-cli-nabeul-det", name: "Détaillant Nabeul Centre", governorateId: "nabeul", category: "DETAILLANT", phone: "72200001", address: "Nabeul" },
  { id: "ops-cli-bizerte-det", name: "Épicerie Bizerte Port", governorateId: "bizerte", category: "DETAILLANT", phone: "72400001", address: "Bizerte" },
]

async function main() {
  await prisma.opsSettings.upsert({
    where: { id: "default" },
    update: {
      legalName: "Amen Global Assistance",
      legalCity: "Gafsa",
      legalAddress: "Zone d'activité — couverture Sud-Ouest Tunisie",
      elfatooraMode: "OFF",
    },
    create: {
      id: "default",
      timbreMillimes: 1000,
      printFormat: "thermal",
      legalName: "Amen Global Assistance",
      legalCity: "Gafsa",
      legalAddress: "Zone d'activité — couverture Sud-Ouest Tunisie",
      elfatooraMode: "OFF",
      bonusConfig: DEFAULT_BONUS,
      payrollConfig: DEFAULT_PAYROLL,
    },
  })

  const admin = await prisma.user.findFirst({ where: { role: "ADMIN" } })

  const depot = await prisma.opsLocation.upsert({
    where: { id: "ops-depot-principal" },
    update: {
      name: "Dépôt Gafsa (Sud-Ouest)",
      address: "Zone industrielle Gafsa",
      lat: 34.425,
      lng: 8.7842,
    },
    create: {
      id: "ops-depot-principal",
      name: "Dépôt Gafsa (Sud-Ouest)",
      kind: "DEPOT",
      address: "Zone industrielle Gafsa",
      lat: 34.425,
      lng: 8.7842,
    },
  })

  const depotNord = await prisma.opsLocation.upsert({
    where: { id: "ops-depot-tunis" },
    update: {},
    create: {
      id: "ops-depot-tunis",
      name: "Dépôt Tunis (extension)",
      kind: "DEPOT",
      address: "Tunis",
      lat: 36.812,
      lng: 10.165,
    },
  })

  const shopGafsa = await prisma.opsLocation.upsert({
    where: { id: "ops-shop-gafsa" },
    update: { name: "Magasin / comptoir Gafsa", kind: "SHOP" },
    create: {
      id: "ops-shop-gafsa",
      name: "Magasin / comptoir Gafsa",
      kind: "SHOP",
      address: "Showroom Gafsa centre",
      lat: 34.422,
      lng: 8.786,
    },
  })

  const vanSud = await prisma.opsLocation.upsert({
    where: { id: "ops-van-1" },
    update: {
      name: "Voiture Sud-Ouest 1",
      address: "Tournée Gafsa — Tozeur — Kébili",
      lat: 34.45,
      lng: 8.8,
      sellerUserId: admin?.id,
    },
    create: {
      id: "ops-van-1",
      name: "Voiture Sud-Ouest 1",
      kind: "VAN",
      sellerUserId: admin?.id,
      address: "Tournée Gafsa — Tozeur — Kébili",
      lat: 34.45,
      lng: 8.8,
    },
  })

  const vanSud2 = await prisma.opsLocation.upsert({
    where: { id: "ops-van-2" },
    update: {},
    create: {
      id: "ops-van-2",
      name: "Voiture Sud 2 (Médenine / Gabès)",
      kind: "VAN",
      sellerUserId: admin?.id,
      address: "Tournée Médenine — Gabès",
      lat: 33.4,
      lng: 10.4,
    },
  })

  const zoneByGov = new Map<string, string>()
  for (const gov of GOVERNORATES) {
    const zone = await prisma.opsZone.upsert({
      where: { id: `ops-zone-${gov.id}` },
      update: { name: `Zone ${gov.name}`, city: gov.name },
      create: {
        id: `ops-zone-${gov.id}`,
        name: gov.region.startsWith("SUD") || gov.region === "CENTRE_OUEST" ? `Cœur ${gov.name}` : `Extension ${gov.name}`,
        city: gov.name,
      },
    })
    zoneByGov.set(gov.id, zone.id)

    if (admin && (gov.region === "SUD_OUEST" || gov.region === "SUD" || gov.region === "CENTRE_OUEST")) {
      await prisma.opsSellerZone.upsert({
        where: { userId_zoneId: { userId: admin.id, zoneId: zone.id } },
        update: {},
        create: { userId: admin.id, zoneId: zone.id },
      })
    }
  }

  // Compat anciens ids Tunis / Ariana
  await prisma.opsZone.upsert({
    where: { id: "ops-zone-tunis" },
    update: { name: "Extension Tunis", city: "Tunis" },
    create: { id: "ops-zone-tunis", name: "Extension Tunis", city: "Tunis" },
  })
  await prisma.opsZone.upsert({
    where: { id: "ops-zone-ariana" },
    update: { name: "Extension Ariana", city: "Ariana" },
    create: { id: "ops-zone-ariana", name: "Extension Ariana", city: "Ariana" },
  })

  const products = [
    {
      sku: "GROS-001",
      barcode: "6190000000011",
      name: "Article gros exemple",
      sell: 12_000,
      cost: 7_000,
      depotQty: 120,
      vanQty: 18,
    },
    {
      sku: "GROS-HUILE-5L",
      barcode: "6190000000028",
      name: "Huile végétale 5 L",
      sell: 28_500,
      cost: 19_000,
      depotQty: 80,
      vanQty: 12,
    },
    {
      sku: "GROS-RIZ-25KG",
      barcode: "6190000000035",
      name: "Riz 25 kg",
      sell: 95_000,
      cost: 72_000,
      depotQty: 45,
      vanQty: 6,
    },
    {
      sku: "DET-EAU-1.5L",
      barcode: "6190000000042",
      name: "Eau minérale 1,5 L (pack)",
      sell: 4_200,
      cost: 2_800,
      depotQty: 200,
      vanQty: 40,
      activity: "DETAIL" as const,
    },
  ]

  const productIds: string[] = []
  for (const item of products) {
    const product = await prisma.opsProduct.upsert({
      where: { sku: item.sku },
      update: { name: item.name, sellMillimes: item.sell, costMillimes: item.cost },
      create: {
        sku: item.sku,
        barcode: item.barcode,
        name: item.name,
        activity: item.activity || "GROS",
        vatBp: 1900,
        sellMillimes: item.sell,
        costMillimes: item.cost,
      },
    })
    productIds.push(product.id)
    await prisma.opsStock.upsert({
      where: { productId_locationId: { productId: product.id, locationId: depot.id } },
      update: { onHand: item.depotQty },
      create: { productId: product.id, locationId: depot.id, onHand: item.depotQty, reserved: 0 },
    })
    await prisma.opsStock.upsert({
      where: { productId_locationId: { productId: product.id, locationId: vanSud.id } },
      update: { onHand: item.vanQty },
      create: { productId: product.id, locationId: vanSud.id, onHand: item.vanQty, reserved: 0 },
    })
    await prisma.opsStock.upsert({
      where: { productId_locationId: { productId: product.id, locationId: vanSud2.id } },
      update: { onHand: Math.max(4, Math.floor(item.vanQty / 2)) },
      create: {
        productId: product.id,
        locationId: vanSud2.id,
        onHand: Math.max(4, Math.floor(item.vanQty / 2)),
        reserved: 0,
      },
    })
    await prisma.opsStock.upsert({
      where: { productId_locationId: { productId: product.id, locationId: depotNord.id } },
      update: {},
      create: { productId: product.id, locationId: depotNord.id, onHand: Math.floor(item.depotQty / 3), reserved: 0 },
    })
    await prisma.opsStock.upsert({
      where: { productId_locationId: { productId: product.id, locationId: shopGafsa.id } },
      update: {},
      create: { productId: product.id, locationId: shopGafsa.id, onHand: Math.floor(item.depotQty / 4), reserved: 0 },
    })
  }

  const mainProductId = productIds[0]

  async function upsertCustomer(row: (typeof SOUTHWEST_CLIENTS)[number] | (typeof OTHER_CLIENTS)[number]) {
    const gov = GOVERNORATES.find((item) => item.id === row.governorateId)
    if (!gov) return
    const zoneId = zoneByGov.get(gov.id) || undefined
    const lat = gov.lat + ("latOffset" in row ? row.latOffset || 0 : 0)
    const lng = gov.lng + ("lngOffset" in row ? row.lngOffset || 0 : 0)
    await prisma.opsCustomer.upsert({
      where: { id: row.id },
      update: {
        name: row.name,
        city: gov.name,
        category: row.category,
        phone: row.phone,
        taxId: "taxId" in row ? row.taxId || null : null,
        address: row.address,
        zoneId,
        lat,
        lng,
        sellerUserId: admin?.id,
        active: true,
      },
      create: {
        id: row.id,
        name: row.name,
        city: gov.name,
        category: row.category,
        phone: row.phone,
        taxId: "taxId" in row ? row.taxId || null : null,
        address: row.address,
        zoneId,
        lat,
        lng,
        sellerUserId: admin?.id,
      },
    })
  }

  for (const client of SOUTHWEST_CLIENTS) await upsertCustomer(client)
  for (const client of OTHER_CLIENTS) await upsertCustomer(client)

  // Fréquences types Sud-Ouest : détaillants 1×/semaine, grossistes 1×/2 semaines
  await prisma.opsCustomer.updateMany({
    where: { category: "DETAILLANT", city: { in: ["Gafsa", "Tozeur", "Kébili", "Tataouine", "Médenine", "Gabès"] } },
    data: { visitEveryDays: 7 },
  })
  await prisma.opsCustomer.updateMany({
    where: { category: "GROSSISTE" },
    data: { visitEveryDays: 14 },
  })
  await prisma.opsCustomer.updateMany({
    where: { category: "SOCIETE" },
    data: { visitEveryDays: 30 },
  })

  if (admin) {
    await prisma.opsSellerProfile.upsert({
      where: { userId: admin.id },
      update: { kind: "SUPERVISEUR", label: "Direction Sud-Ouest" },
      create: { userId: admin.id, kind: "SUPERVISEUR", label: "Direction Sud-Ouest" },
    })
  }

  // Anciens ids démo → rattachés Sud-Ouest / conservés
  await prisma.opsCustomer.upsert({
    where: { id: "ops-client-demo" },
    update: {
      name: "Détaillant démo Gafsa",
      city: "Gafsa",
      category: "DETAILLANT",
      zoneId: zoneByGov.get("gafsa"),
      lat: 34.43,
      lng: 8.79,
      phone: "20000000",
    },
    create: {
      id: "ops-client-demo",
      name: "Détaillant démo Gafsa",
      city: "Gafsa",
      category: "DETAILLANT",
      zoneId: zoneByGov.get("gafsa"),
      phone: "20000000",
      lat: 34.43,
      lng: 8.79,
    },
  })

  const supplier = await prisma.opsSupplier.upsert({
    where: { id: "ops-supplier-demo" },
    update: {},
    create: { id: "ops-supplier-demo", name: "Fournisseur import", currency: "USD" },
  })
  const existingDeal = await prisma.opsSupplierDeal.findFirst({ where: { supplierId: supplier.id } })
  if (!existingDeal) {
    await prisma.opsSupplierDeal.create({
      data: {
        supplierId: supplier.id,
        productId: mainProductId,
        label: "Gratuité dès 100 unités",
        tiers: [{ minQty: 100, freeQty: 5, rebateBp: 300 }],
      },
    })
  }

  const month = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`
  for (const activity of ["GROS", "DETAIL"] as const) {
    const goal = await prisma.opsObjective.findFirst({ where: { month, metric: "TURNOVER", activity } })
    if (!goal) {
      await prisma.opsObjective.create({
        data: {
          month,
          activity,
          metric: "TURNOVER",
          targetMillimes: activity === "GROS" ? 35_000_000 : 12_000_000,
        },
      })
    }
  }

  const team = await prisma.opsTeam.upsert({
    where: { id: "ops-team-vente" },
    update: { name: "Équipe Sud-Ouest" },
    create: { id: "ops-team-vente", name: "Équipe Sud-Ouest" },
  })

  if (admin) {
    await prisma.opsEmployee.upsert({
      where: { userId: admin.id },
      update: { poste: "Direction Sud-Ouest", teamId: team.id },
      create: {
        userId: admin.id,
        name: admin.name || "Gérant",
        poste: "Direction Sud-Ouest",
        contract: "CDI",
        baseMillimes: 2_000_000,
        teamId: team.id,
      },
    })
  }

  // Tournée Sud-Ouest : supprimer anciennes étapes si re-seed de la même tournée
  const tourSud = await prisma.opsTour.upsert({
    where: { id: "ops-tour-sud-ouest" },
    update: {
      name: "Tournée Sud-Ouest (Gafsa → Tozeur → Kébili)",
      sellerUserId: admin?.id || "demo",
      locationId: vanSud.id,
      date: new Date(),
      status: "PLANNED",
    },
    create: {
      id: "ops-tour-sud-ouest",
      name: "Tournée Sud-Ouest (Gafsa → Tozeur → Kébili)",
      sellerUserId: admin?.id || "demo",
      locationId: vanSud.id,
      date: new Date(),
      status: "PLANNED",
    },
  })
  await prisma.opsTourStop.deleteMany({ where: { tourId: tourSud.id } })
  await prisma.opsTourStop.createMany({
    data: [
      { tourId: tourSud.id, label: "Dépôt Gafsa", lat: 34.425, lng: 8.7842, sort: 0, customerId: "ops-cli-gafsa-gros" },
      { tourId: tourSud.id, label: "Épicerie El Amel", lat: 34.425, lng: 8.7842, sort: 1, customerId: "ops-cli-gafsa-det-1" },
      { tourId: tourSud.id, label: "Tozeur — Palmier", lat: 33.9197, lng: 8.1335, sort: 2, customerId: "ops-cli-tozeur-det" },
      { tourId: tourSud.id, label: "Tozeur — Grossiste Sahara", lat: 33.9347, lng: 8.1335, sort: 3, customerId: "ops-cli-tozeur-gros" },
      { tourId: tourSud.id, label: "Kébili — Grossiste dattes", lat: 33.7044, lng: 8.969, sort: 4, customerId: "ops-cli-kebili-gros" },
      { tourId: tourSud.id, label: "Douz", lat: 33.5844, lng: 9.049, sort: 5, customerId: "ops-cli-kebili-det" },
    ],
  })

  await prisma.opsTour.upsert({
    where: { id: "ops-tour-demo" },
    update: {
      name: "Tournée Sud (Médenine — Gabès)",
      locationId: vanSud2.id,
      sellerUserId: admin?.id || "demo",
      date: new Date(),
    },
    create: {
      id: "ops-tour-demo",
      name: "Tournée Sud (Médenine — Gabès)",
      sellerUserId: admin?.id || "demo",
      locationId: vanSud2.id,
      date: new Date(),
    },
  })
  await prisma.opsTourStop.deleteMany({ where: { tourId: "ops-tour-demo" } })
  await prisma.opsTourStop.createMany({
    data: [
      { tourId: "ops-tour-demo", label: "Médenine centre", lat: 33.3549, lng: 10.5055, sort: 0, customerId: "ops-cli-medenine-det" },
      { tourId: "ops-tour-demo", label: "Gabès port", lat: 33.8815, lng: 10.0982, sort: 1, customerId: "ops-cli-gabes-gros" },
      { tourId: "ops-tour-demo", label: "Gabès détail", lat: 33.8915, lng: 10.0982, sort: 2, customerId: "ops-cli-gabes-det" },
    ],
  })

  const shop = await prisma.amenShopProduct.findFirst({ where: { isActive: true }, select: { id: true } })
  if (shop) {
    await prisma.amenShopProduct.update({
      where: { id: shop.id },
      data: { opsProductId: mainProductId },
    })
  }

  console.log("Seed Ops Sud-Ouest prêt.", {
    governorates: GOVERNORATES.length,
    southwestClients: SOUTHWEST_CLIENTS.length,
    otherClients: OTHER_CLIENTS.length,
    depot: depot.id,
    vans: [vanSud.id, vanSud2.id],
    products: productIds.length,
    linkedShopProduct: shop?.id || null,
  })
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
