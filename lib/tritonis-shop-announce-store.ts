import { prisma } from "@/lib/prisma"
import type { ShopAnnouncementRecord } from "@/lib/amen-shop-announce"
import type { ShopText } from "@/lib/amen-shop-catalog"

function parseJson(value: unknown) {
  if (value == null) return {}
  if (typeof value === "string") {
    try {
      return JSON.parse(value)
    } catch {
      return value
    }
  }
  if (Buffer.isBuffer(value)) {
    try {
      return JSON.parse(value.toString("utf8"))
    } catch {
      return {}
    }
  }
  return value
}

function asBool(value: unknown) {
  if (Buffer.isBuffer(value)) return value[0] === 1
  if (typeof value === "bigint") return value !== BigInt(0)
  return Boolean(Number(value))
}

function mapRow(row: Record<string, unknown>): ShopAnnouncementRecord {
  return {
    id: String(row.id),
    slot: String(row.slot),
    tone: String(row.tone || ""),
    href: String(row.href || "/tritonis-shop"),
    productId: row.productId ? String(row.productId) : null,
    imageUrl: row.imageUrl ? String(row.imageUrl) : null,
    kicker: parseJson(row.kicker),
    title: parseJson(row.title),
    line: parseJson(row.line),
    cta: parseJson(row.cta),
    sortOrder: Number(row.sortOrder || 0),
    isActive: asBool(row.isActive),
  }
}

export async function findTritonisShopAnnouncements(): Promise<ShopAnnouncementRecord[]> {
  try {
    const rows = await prisma.$queryRaw<Array<Record<string, unknown>>>`
      SELECT id, slot, tone, href, productId, imageUrl, kicker, title, \`line\`, cta, sortOrder, isActive
      FROM tritonis_shop_announcements
      ORDER BY slot ASC, sortOrder ASC, createdAt ASC
    `
    return rows.map(mapRow)
  } catch {
    return []
  }
}

export async function findTritonisShopAnnouncement(id: string) {
  const rows = await prisma.$queryRaw<Array<Record<string, unknown>>>`
    SELECT id, slot, tone, href, productId, imageUrl, kicker, title, \`line\`, cta, sortOrder, isActive
    FROM tritonis_shop_announcements
    WHERE id = ${id}
    LIMIT 1
  `
  return rows[0] ? mapRow(rows[0]) : null
}

export async function insertTritonisShopAnnouncement(data: {
  id: string
  slot: string
  tone: string
  href: string
  productId: string | null
  imageUrl: string | null
  kicker: ShopText
  title: ShopText
  line: ShopText
  cta: ShopText
  sortOrder: number
  isActive: boolean
}) {
  await prisma.$executeRaw`
    INSERT INTO tritonis_shop_announcements
      (id, slot, tone, href, productId, imageUrl, kicker, title, \`line\`, cta, sortOrder, isActive, createdAt, updatedAt)
    VALUES (
      ${data.id},
      ${data.slot},
      ${data.tone},
      ${data.href},
      ${data.productId},
      ${data.imageUrl},
      CAST(${JSON.stringify(data.kicker)} AS JSON),
      CAST(${JSON.stringify(data.title)} AS JSON),
      CAST(${JSON.stringify(data.line)} AS JSON),
      CAST(${JSON.stringify(data.cta)} AS JSON),
      ${data.sortOrder},
      ${data.isActive ? 1 : 0},
      NOW(),
      NOW()
    )
  `
  return data.id
}

export async function updateTritonisShopAnnouncement(
  id: string,
  data: {
    slot: string
    tone: string
    href: string
    productId: string | null
    imageUrl: string | null
    kicker: ShopText
    title: ShopText
    line: ShopText
    cta: ShopText
    sortOrder: number
    isActive: boolean
  },
) {
  await prisma.$executeRaw`
    UPDATE tritonis_shop_announcements
    SET
      slot = ${data.slot},
      tone = ${data.tone},
      href = ${data.href},
      productId = ${data.productId},
      imageUrl = ${data.imageUrl},
      kicker = CAST(${JSON.stringify(data.kicker)} AS JSON),
      title = CAST(${JSON.stringify(data.title)} AS JSON),
      \`line\` = CAST(${JSON.stringify(data.line)} AS JSON),
      cta = CAST(${JSON.stringify(data.cta)} AS JSON),
      sortOrder = ${data.sortOrder},
      isActive = ${data.isActive ? 1 : 0},
      updatedAt = NOW()
    WHERE id = ${id}
  `
}

export async function removeTritonisShopAnnouncement(id: string) {
  await prisma.$executeRaw`DELETE FROM tritonis_shop_announcements WHERE id = ${id}`
}
