import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import test from "node:test"
import { executeAmenPublicImport, type AmenDatabase, type AmenTx } from "./execute"
import { validateAmenPublicCatalog } from "./validate"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..")
const text = (value: string) => ({ fr: value, en: value, ar: value })

function amenExport() {
  return {
    categories: [
      {
        id: "cat-parent",
        slug: "electronics",
        icon: "phone",
        name: text("Electronique"),
        tagline: text("Gros"),
        description: text("Rayon"),
        items: [text("Telephones")],
        origins: [text("Chine")],
        moq: text("10"),
        leadTime: text("15 jours"),
        sortOrder: 1,
        isActive: true,
        parentSlug: null,
      },
      {
        id: "cat-child",
        slug: "phones",
        icon: "computer",
        name: text("Telephones"),
        tagline: text("Mobiles"),
        description: text("Smartphones"),
        items: [],
        origins: [],
        moq: text("5"),
        leadTime: text("7 jours"),
        parentSlug: "electronics",
      },
    ],
    products: [
      {
        id: "prod-1",
        categorySlug: "phones",
        channel: "wholesale",
        kind: "smartphone",
        name: text("Modele"),
        description: text("Description"),
        spec: text("Ecran"),
        specs: [{ label: text("Ecran"), value: text("6 pouces") }],
        moq: 2,
        priceTnd: 0,
        isActive: true,
        sortOrder: 0,
        opsProductId: null,
      },
    ],
    productImages: [
      { id: "img-1", productId: "prod-1", url: "/shop/products/a.webp", alt: "Face", sortOrder: 0 },
    ],
    announcements: [
      {
        id: "ann-1",
        slot: "home",
        tone: "tws",
        href: "/gros",
        productId: "prod-1",
        imageUrl: "/shop/hero/a.webp",
        kicker: text("Nouveau"),
        title: text("Offre"),
        line: text("Cette semaine"),
        cta: text("Voir"),
        sortOrder: 0,
        isActive: true,
      },
    ],
    vehicles: [
      {
        id: "veh-1",
        businessUnit: "AMEN",
        channel: "PUBLIC",
        brand: "Marque",
        model: "Modele",
        year: 2020,
        version: "Base",
        versionId: null,
        price: 0,
        currency: "TND",
        showPrices: false,
        mileage: 12000,
        fuelType: "Essence",
        transmission: "Manuelle",
        color: "Blanc",
        condition: "occasion",
        status: "AVAILABLE",
        description: text("Occasion"),
        descriptionIA: text("Fiche"),
        images: ["https://cdn.public.blob.vercel-storage.com/car.webp"],
        technicalInfo: { doors: 4 },
        countryOfOrigin: "DE",
        hsCode: "8703",
        weight: 1400,
        userId: null,
      },
    ],
  }
}

function memoryAmen(seed?: { categories?: Array<{ id: string; slug: string }>; vehicles?: Array<{ id: string; businessUnit: string }> }) {
  const rows = {
    categories: [...(seed?.categories ?? [])] as Array<Record<string, unknown>>,
    products: [] as Array<Record<string, unknown>>,
    images: [] as Array<Record<string, unknown>>,
    announcements: [] as Array<Record<string, unknown>>,
    vehicles: [...(seed?.vehicles ?? [])] as Array<Record<string, unknown>>,
  }
  const calls: string[] = []
  const guard = <T extends object>(api: T) => new Proxy(api, {
    get(target, prop) {
      const name = String(prop)
      if (/update|delete|upsert/i.test(name)) throw new Error("Ecriture destructive interdite.")
      const value = target[prop as keyof T]
      return typeof value === "function" ? value.bind(target) : value
    },
  })
  const tx = {
    amenShopCategory: guard({
      findUnique: async ({ where }: { where: { id?: string; slug?: string } }) =>
        rows.categories.find((row) => (where.id ? row.id === where.id : row.slug === where.slug)) || null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        calls.push("category")
        rows.categories.push(data)
        return data
      },
    }),
    amenShopProduct: guard({
      findUnique: async ({ where }: { where: { id: string } }) => rows.products.find((row) => row.id === where.id) || null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        calls.push("product")
        rows.products.push(data)
        return data
      },
    }),
    shopProductImage: guard({
      findUnique: async ({ where }: { where: { id: string } }) => rows.images.find((row) => row.id === where.id) || null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        calls.push("image")
        rows.images.push(data)
        return data
      },
    }),
    amenShopAnnouncement: guard({
      findUnique: async ({ where }: { where: { id: string } }) => rows.announcements.find((row) => row.id === where.id) || null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        calls.push("announcement")
        rows.announcements.push(data)
        return data
      },
    }),
    vehicle: guard({
      findUnique: async ({ where }: { where: { id: string } }) => rows.vehicles.find((row) => row.id === where.id) || null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        calls.push("vehicle")
        rows.vehicles.push(data)
        return data
      },
    }),
  }
  const timeouts: Array<number | undefined> = []
  return {
    rows,
    calls,
    timeouts,
    db: {
      $transaction: async <T>(fn: (tx: AmenTx) => Promise<T>, options?: { timeout?: number }) => {
        timeouts.push(options?.timeout)
        const snapshot = structuredClone(rows)
        try {
          return await fn(tx as unknown as AmenTx)
        } catch (error) {
          rows.categories.splice(0, rows.categories.length, ...snapshot.categories)
          rows.products.splice(0, rows.products.length, ...snapshot.products)
          rows.images.splice(0, rows.images.length, ...snapshot.images)
          rows.announcements.splice(0, rows.announcements.length, ...snapshot.announcements)
          rows.vehicles.splice(0, rows.vehicles.length, ...snapshot.vehicles)
          throw error
        }
      },
    },
  }
}

function codes(input: unknown) {
  return validateAmenPublicCatalog(input).errors.map((error) => error.code)
}

test("catalogue valide, parents avant enfants, champs prives exclus du resultat", () => {
  const reversed = amenExport()
  reversed.categories.reverse()
  const result = validateAmenPublicCatalog(reversed)
  assert.equal(result.ok, true)
  assert.deepEqual(result.categories.map((row) => row.slug), ["electronics", "phones"])
  assert.equal(result.counts.vehicles, 1)
  assert.equal(result.vehicles[0].status, "AVAILABLE")
  assert.equal("userId" in result.vehicles[0], false)
  assert.equal("versionId" in result.vehicles[0], false)
  assert.equal("opsProductId" in result.products[0], false)
  assert.equal(result.products[0].priceTnd, 0)
})

test("collection inconnue, champ prive et valeur sensible absents du rapport", () => {
  const input = amenExport() as Record<string, unknown>
  input.customers = [{ password: "SECRET-AMEN-VALUE" }]
  const result = validateAmenPublicCatalog(input)
  assert.equal(result.ok, false)
  assert.equal(codes(input).includes("sensitive") || codes(input).includes("unknown"), true)
  assert.equal(JSON.stringify(result.errors).includes("SECRET-AMEN-VALUE"), false)
  const vehicle = amenExport()
  ;(vehicle.vehicles[0] as Record<string, unknown>).vin = "SECRET-VIN-VALUE"
  const rejected = validateAmenPublicCatalog(vehicle)
  assert.equal(rejected.ok, false)
  assert.equal(JSON.stringify(rejected.errors).includes("SECRET-VIN-VALUE"), false)
})

test("slug, identifiant, parent, cycle et relation produit", () => {
  const duplicateSlug = amenExport()
  duplicateSlug.categories[1].slug = "electronics"
  assert.equal(codes(duplicateSlug).includes("duplicate"), true)
  const duplicateId = amenExport()
  duplicateId.products.push({ ...duplicateId.products[0] })
  assert.equal(codes(duplicateId).includes("duplicate"), true)
  const missingParent = amenExport()
  missingParent.categories[1].parentSlug = "absent"
  assert.equal(codes(missingParent).includes("relation"), true)
  const selfParent = amenExport()
  selfParent.categories[0].parentSlug = "electronics"
  assert.equal(codes(selfParent).includes("cycle"), true)
  const missingCategory = amenExport()
  missingCategory.products[0].categorySlug = "absent"
  assert.equal(codes(missingCategory).includes("relation"), true)
  const missingProduct = amenExport()
  missingProduct.productImages[0].productId = "absent"
  assert.equal(codes(missingProduct).includes("relation"), true)
})

test("URL d'images, annonces et icones", () => {
  const blob = amenExport()
  blob.productImages[0].url = "https://blob.vercel-storage.com/a.webp"
  assert.equal(validateAmenPublicCatalog(blob).ok, true)
  const unsplash = amenExport()
  unsplash.productImages[0].url = "https://images.unsplash.com/photo.jpg"
  assert.equal(codes(unsplash).includes("url"), true)
  const query = amenExport()
  query.vehicles[0].images = ["https://cdn.public.blob.vercel-storage.com/a.webp?token=SECRET-QUERY"]
  const queryResult = validateAmenPublicCatalog(query)
  assert.equal(queryResult.ok, false)
  assert.equal(JSON.stringify(queryResult.errors).includes("SECRET-QUERY"), false)
  const traversal = amenExport()
  traversal.productImages[0].url = "/shop/../secret.webp"
  assert.equal(codes(traversal).includes("url"), true)
  const href = amenExport()
  href.announcements[0].href = "https://example.com/gros"
  assert.equal(codes(href).includes("url"), true)
  const icon = amenExport()
  icon.categories[0].icon = "unknown"
  assert.equal(codes(icon).includes("enum"), true)
})

test("vehicules AMEN acceptes, TRADING et statuts prives refuses", () => {
  const sold = amenExport()
  sold.vehicles[0].status = "SOLD"
  assert.equal(validateAmenPublicCatalog(sold).ok, true)
  for (const status of ["HIDDEN", "RESERVED", "SOLD_OUT", "INCOMING"]) {
    const input = amenExport()
    input.vehicles[0].status = status
    assert.equal(codes(input).includes("enum"), true)
  }
  const trading = amenExport()
  trading.vehicles[0].businessUnit = "TRADING"
  assert.equal(codes(trading).includes("classification"), true)
  const wholesale = amenExport()
  wholesale.vehicles[0].channel = "WHOLESALE"
  assert.equal(codes(wholesale).includes("classification"), true)
  const neuf = amenExport()
  neuf.vehicles[0].condition = "neuf"
  assert.equal(codes(neuf).includes("enum"), true)
  const linked = amenExport()
  ;(linked.vehicles[0] as { userId: string | null }).userId = "user-1"
  assert.equal(codes(linked).includes("private"), true)
  const ops = amenExport()
  ;(ops.products[0] as { opsProductId: string | null }).opsProductId = "ops-1"
  assert.equal(codes(ops).includes("private"), true)
})

test("annonces facultatives et prix nul accepte", () => {
  const input = amenExport()
  delete (input as { announcements?: unknown }).announcements
  const result = validateAmenPublicCatalog(input)
  assert.equal(result.ok, true)
  assert.equal(result.counts.announcements, 0)
})

test("import idempotent, timeout 120s, aucune ecriture destructive", async () => {
  const store = memoryAmen()
  const first = await executeAmenPublicImport(store.db, amenExport())
  const second = await executeAmenPublicImport(store.db, amenExport())
  assert.equal(first.created.categories, 2)
  assert.equal(first.created.vehicles, 1)
  assert.equal(second.created.products, 0)
  assert.equal(second.skipped.products, 1)
  assert.equal(second.skipped.vehicles, 1)
  assert.equal(store.rows.products.length, 1)
  assert.deepEqual(store.timeouts, [120000, 120000])
  assert.equal(store.calls.includes("category"), true)
  assert.equal(JSON.stringify(store.rows.vehicles[1] ?? store.rows.vehicles[0]).includes("userId"), false)
  assert.equal(JSON.stringify(store.rows.products[0]).includes("opsProductId"), false)
})

test("conflit de slug ou de vehicule TRADING annule toute la transaction", async () => {
  const slug = memoryAmen({ categories: [{ id: "other", slug: "electronics" }] })
  await assert.rejects(() => executeAmenPublicImport(slug.db, amenExport()), /Conflit de catégorie/)
  assert.equal(slug.rows.categories.length, 1)
  assert.equal(slug.rows.products.length, 0)

  const sameId = memoryAmen({ categories: [{ id: "cat-parent", slug: "autre-rayon" }] })
  await assert.rejects(() => executeAmenPublicImport(sameId.db, amenExport()), /Conflit de catégorie/)
  assert.equal(sameId.rows.categories.length, 1)
  assert.equal(sameId.rows.categories[0].slug, "autre-rayon")

  const trading = memoryAmen({ vehicles: [{ id: "veh-1", businessUnit: "TRADING" }] })
  await assert.rejects(() => executeAmenPublicImport(trading.db, amenExport()), /autre activité/)
  assert.equal(trading.rows.categories.length, 0)
  assert.equal(trading.rows.vehicles.length, 1)
  assert.equal(trading.rows.vehicles[0].businessUnit, "TRADING")
})

test("vehicule AMEN deja present ignore, validation invalide sans transaction", async () => {
  const store = memoryAmen({ vehicles: [{ id: "veh-1", businessUnit: "AMEN" }] })
  const written = await executeAmenPublicImport(store.db, amenExport())
  assert.equal(written.created.vehicles, 0)
  assert.equal(written.skipped.vehicles, 1)
  assert.equal(written.created.categories, 2)
  assert.equal(store.rows.vehicles.length, 1)

  let opened = false
  const db: AmenDatabase = {
    $transaction: async <T,>() => {
      opened = true
      return undefined as T
    },
  }
  const invalid = amenExport()
  invalid.vehicles[0].businessUnit = "TRADING"
  await assert.rejects(() => executeAmenPublicImport(db, invalid))
  assert.equal(opened, false)
})

function runCli(args: string[], databaseUrl: string) {
  const directory = mkdtempSync(path.join(tmpdir(), "amen-import-"))
  const file = path.join(directory, "export.json")
  writeFileSync(file, JSON.stringify(amenExport()))
  const result = spawnSync(process.execPath, ["--import", "tsx", "scripts/import-public-catalog.ts", ...args, "--file", file], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, DATABASE_URL: databaseUrl },
  })
  rmSync(directory, { recursive: true, force: true })
  return result
}

test("simulation sans --confirm n'ouvre pas la base et n'affiche pas de secret", () => {
  const marker = "SECRET-SIMULATION-VALUE"
  const result = runCli([], `mysql://fyp_engineering:${marker}@db.example.com:3306/production`)
  const output = `${result.stdout || ""}\n${result.stderr || ""}`
  assert.equal(result.status, 0)
  assert.equal(output.includes("simulation"), true)
  assert.equal(output.includes("Aucune ecriture"), true)
  assert.equal(output.includes(marker), false)
  assert.equal(output.includes("Cible acceptee"), false)
})

test("--confirm refuse une cible non autorisee avant Prisma et sans afficher le secret", () => {
  const marker = "SECRET-CONFIRM-VALUE"
  const result = runCli(["--confirm"], `mysql://fyp_engineering:${marker}@db.example.com:3306/fyp_engineering`)
  const output = `${result.stdout || ""}\n${result.stderr || ""}`
  assert.equal(result.status, 1)
  assert.equal(output.includes("Cible refusee") || output.includes("Hôte refusé") || output.includes("Hote refuse"), true)
  assert.equal(output.includes(marker), false)
})

test("--confirm n'ouvre pas la base quand la validation echoue", () => {
  const directory = mkdtempSync(path.join(tmpdir(), "amen-import-"))
  const file = path.join(directory, "export.json")
  const input = amenExport()
  input.vehicles[0].businessUnit = "TRADING"
  writeFileSync(file, JSON.stringify(input))
  const marker = "SECRET-INVALID-VALUE"
  const result = spawnSync(process.execPath, ["--import", "tsx", "scripts/import-public-catalog.ts", "--confirm", "--file", file], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, DATABASE_URL: `mysql://fyp_engineering:${marker}@mysql:3306/fyp_engineering` },
  })
  rmSync(directory, { recursive: true, force: true })
  const output = `${result.stdout || ""}\n${result.stderr || ""}`
  assert.equal(result.status, 1)
  assert.equal(output.includes("classification"), true)
  assert.equal(output.includes("Cible acceptee"), false)
  assert.equal(output.includes(marker), false)
})
