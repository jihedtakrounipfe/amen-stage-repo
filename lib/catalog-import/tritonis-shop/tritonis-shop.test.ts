import assert from "node:assert/strict"
import test from "node:test"
import { parseDatabaseTarget } from "../local-database"
import { executeTritonisShopImport, type ShopTx } from "./execute"
import { validateTritonisShopExport } from "./validate"

const text = (value: string) => ({ fr: value, en: value })

function shopExport() {
  return {
    categories: [
      { id: "cat-parent", slug: "audio", name: text("Audio"), description: null, sortOrder: 0, isActive: true, parentSlug: null },
      { id: "cat-child", slug: "earbuds", name: text("Écouteurs"), description: text("Audio"), sortOrder: 1, isActive: true, parentSlug: "audio" },
    ],
    products: [
      {
        id: "prod-1",
        categorySlug: "earbuds",
        name: text("Écouteurs"),
        description: text("Sans fil"),
        price: 89,
        currency: "CAD",
        imageUrl: "https://example.public.blob.vercel-storage.com/a.webp",
        origin: "Chine",
        specs: [{ label: "Type", value: "Bluetooth" }],
        stockQty: 4,
        isActive: true,
        sortOrder: 0,
      },
    ],
    productImages: [
      { id: "img-1", productId: "prod-1", url: "https://example.public.blob.vercel-storage.com/a.webp", alt: "Face", sortOrder: 0 },
    ],
    announcements: [
      {
        id: "ann-1",
        slot: "home",
        tone: "tws",
        href: "/tritonis-shop",
        productId: "prod-1",
        imageUrl: null,
        kicker: text("Nouveau"),
        title: text("Audio"),
        line: text("Cette semaine"),
        cta: text("Voir"),
        sortOrder: 0,
        isActive: true,
      },
    ],
  }
}

function memoryShop() {
  const amen = { writes: 0 }
  const rows = {
    categories: [] as Array<Record<string, unknown>>,
    products: [] as Array<Record<string, unknown>>,
    images: [] as Array<Record<string, unknown>>,
    announcements: [] as Array<Record<string, unknown>>,
  }
  const tx = {
    tritonisShopCategory: {
      findUnique: async ({ where }: { where: { id?: string; slug?: string } }) =>
        rows.categories.find((row) => row.id === where.id || row.slug === where.slug) || null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        rows.categories.push(data)
        return data
      },
    },
    tritonisShopProduct: {
      findUnique: async ({ where }: { where: { id: string } }) => rows.products.find((row) => row.id === where.id) || null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        rows.products.push(data)
        return data
      },
    },
    tritonisShopProductImage: {
      findUnique: async ({ where }: { where: { id: string } }) => rows.images.find((row) => row.id === where.id) || null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        rows.images.push(data)
        return data
      },
    },
    tritonisShopAnnouncement: {
      findUnique: async ({ where }: { where: { id: string } }) => rows.announcements.find((row) => row.id === where.id) || null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        rows.announcements.push(data)
        return data
      },
    },
  }
  const guarded = new Proxy(tx, {
    get(target, prop) {
      if (String(prop).toLowerCase().includes("amen")) {
        amen.writes += 1
        throw new Error("Écriture Amen interdite.")
      }
      return target[prop as keyof typeof target]
    },
  })
  return {
    amen,
    rows,
    db: { $transaction: async <T>(fn: (tx: ShopTx) => Promise<T>) => fn(guarded as unknown as ShopTx) },
  }
}

test("export boutique valide et ordre parents avant enfants", () => {
  const result = validateTritonisShopExport(shopExport())
  assert.equal(result.ok, true)
  assert.deepEqual(result.categories.map((row) => row.slug), ["audio", "earbuds"])
  assert.equal(result.counts.products, 1)
})

test("champ inconnu et champ privé refusés sans recopier la valeur", () => {
  const input = shopExport() as Record<string, unknown>
  input.secretDump = { password: "SECRET-SHOP-VALUE" }
  const result = validateTritonisShopExport(input)
  assert.equal(result.ok, false)
  assert.equal(result.errors.some((error) => error.code === "sensitive" || error.code === "unknown"), true)
  assert.equal(JSON.stringify(result.errors).includes("SECRET-SHOP-VALUE"), false)
})

test("relation image et doublon refusés", () => {
  const missing = shopExport()
  missing.productImages[0].productId = "absent"
  assert.equal(validateTritonisShopExport(missing).errors.some((error) => error.code === "relation"), true)
  const duplicate = shopExport()
  duplicate.products.push({ ...duplicate.products[0] })
  assert.equal(validateTritonisShopExport(duplicate).errors.some((error) => error.code === "duplicate"), true)
})

test("import idempotent sans écrire dans Amen", async () => {
  const store = memoryShop()
  const first = await executeTritonisShopImport(store.db, shopExport())
  const second = await executeTritonisShopImport(store.db, shopExport())
  assert.equal(first.created.products, 1)
  assert.equal(second.created.products, 0)
  assert.equal(second.skipped.products, 1)
  assert.equal(store.rows.products.length, 1)
  assert.equal(store.amen.writes, 0)
})

test("cible locale seulement", () => {
  const accepted = parseDatabaseTarget("mysql://fyp_engineering:secret@127.0.0.1:3307/fyp_engineering")
  assert.equal(accepted.database, "fyp_engineering")
  assert.throws(() => parseDatabaseTarget("mysql://fyp_engineering:secret@db.tritonismotors.com:3306/fyp_engineering"))
  assert.throws(() => parseDatabaseTarget("mysql://fyp_engineering:secret@127.0.0.1:3307/production"))
})
