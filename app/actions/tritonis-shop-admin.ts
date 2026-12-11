"use server"

import { randomUUID } from "crypto"
import { revalidatePath, revalidateTag } from "next/cache"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { deleteFromBlob, uploadToBlob } from "@/lib/vercel-blob"
import { optimizeVehicleImage } from "@/lib/optimize-image"
import { TRITONIS_SHOP_CATALOG_TAG } from "@/lib/tritonis-shop-catalog"
import {
  createTritonisProductImage,
  deleteTritonisProductImageRow,
  getTritonisProductImageById,
  getTritonisProductImageMaxSort,
  ensureTritonisLegacyImageInGallery,
  syncTritonisShopPrimaryImage,
} from "@/lib/tritonis-shop-product-images"
import { linesToSpecs } from "@/lib/tritonis-shop-filters"
import type { ShopText } from "@/lib/amen-shop-catalog"
import {
  kickerWithProductIds,
  shopText as promoShopText,
  TRITONIS_PROMO_TONES,
  TRITONIS_PROMO_TONE_COLORS,
  normalizePromoBannerColor,
  composePromoCopyHtml,
} from "@/lib/tritonis-shop-promo"
import { sanitizeAnnounceHtml } from "@/lib/amen-shop-announce"
import { sanitizeAnnounceMarkup } from "@/lib/article-html"
import {
  findTritonisShopAnnouncement,
  findTritonisShopAnnouncements,
  insertTritonisShopAnnouncement,
  removeTritonisShopAnnouncement,
  updateTritonisShopAnnouncement,
} from "@/lib/tritonis-shop-announce-store"
import type { Prisma } from "@prisma/client"

const BLOB_PREFIX = "TRITONIS_ENT/shop/products"

function revalidateShop() {
  revalidateTag(TRITONIS_SHOP_CATALOG_TAG)
  revalidatePath("/admin/tritonis-shop")
  revalidatePath("/admin/tritonis-shop/produits")
  revalidatePath("/admin/tritonis-shop/categories")
  revalidatePath("/admin/tritonis-shop/annonces")
  revalidatePath("/tritonis-shop")
  revalidatePath("/tritonis-shop/produits")
  revalidatePath("/tritonis-shop/categories")
}

function slugifyShopCategory(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
}

export async function listTritonisShopAdminProducts() {
  await requirePermission("trading:shop:read")
  return prisma.tritonisShopProduct.findMany({
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
    include: { category: { select: { slug: true, name: true } } },
  })
}

export async function listTritonisShopAdminCategories() {
  await requirePermission("trading:shop:read")
  const rows = await prisma.tritonisShopCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
    include: { _count: { select: { products: true } } },
  })
  return rows.map((row) => ({
    ...row,
    _count: {
      products: row._count.products,
      children: rows.filter((item) => item.parentSlug === row.slug).length,
    },
  }))
}

export async function getTritonisShopAdminProduct(id: string) {
  await requirePermission("trading:shop:read")
  return prisma.tritonisShopProduct.findUnique({ where: { id } })
}

export async function listTritonisShopAdminProductImages(productId: string) {
  await requirePermission("trading:shop:read")
  return ensureTritonisLegacyImageInGallery(productId)
}

export async function toggleTritonisShopProductActive(id: string, isActive: boolean) {
  await requirePermission("trading:shop:update")
  await prisma.tritonisShopProduct.update({ where: { id }, data: { isActive } })
  revalidateShop()
  return { success: true }
}

export async function upsertTritonisShopProduct(formData: FormData) {
  const id = String(formData.get("id") || "").trim()
  if (id) await requirePermission("trading:shop:update")
  else await requirePermission("trading:shop:create")

  const newCategory = String(formData.get("newCategory") || "").trim()
  let categorySlug = String(formData.get("categorySlug") || "").trim()
  if (newCategory) {
    const slug = slugifyShopCategory(newCategory)
    if (!slug) return { success: false, error: "Nom de catégorie invalide." }
    await prisma.tritonisShopCategory.upsert({
      where: { slug },
      update: { isActive: true, name: { fr: newCategory, en: newCategory } as Prisma.InputJsonValue },
      create: {
        slug,
        name: { fr: newCategory, en: newCategory } as Prisma.InputJsonValue,
        isActive: true,
        sortOrder: 99,
      },
    })
    categorySlug = slug
  }
  const nameFr = String(formData.get("name_fr") || "").trim()
  const descriptionFr = String(formData.get("description_fr") || "").trim()
  const price = Number(formData.get("price"))
  const currency = String(formData.get("currency") || "CAD").trim()
  const origin = String(formData.get("origin") || "").trim() || null
  const isActive = formData.get("isActive") === "on" || formData.get("isActive") === "true"
  const sortOrder = Number(formData.get("sortOrder") || 0)
  const stockQty = Math.max(0, Math.floor(Number(formData.get("stockQty") || 0)))
  const specs = linesToSpecs(String(formData.get("specs") || ""))

  if (!categorySlug || !nameFr || !Number.isFinite(price)) {
    return { success: false, error: "Champs requis manquants" }
  }

  const data = {
    categorySlug,
    name: { fr: nameFr, en: nameFr } as Prisma.InputJsonValue,
    description: descriptionFr ? ({ fr: descriptionFr } as Prisma.InputJsonValue) : undefined,
    price,
    currency,
    origin,
    isActive,
    sortOrder,
    stockQty,
    specs: specs as Prisma.InputJsonValue,
  }

  let productId = id
  if (id) {
    await prisma.tritonisShopProduct.update({ where: { id }, data })
  } else {
    productId = `ts-${categorySlug}-${Date.now()}`
    await prisma.tritonisShopProduct.create({ data: { ...data, id: productId } })
  }

  revalidateShop()
  return { success: true as const, id: productId }
}

export async function uploadTritonisShopProductImage(formData: FormData) {
  await requirePermission("trading:shop:update")
  const productId = String(formData.get("productId") || "").trim()
  const file = formData.get("file")
  if (!productId || !(file instanceof File) || file.size < 1) {
    return { ok: false as const, error: "Fichier ou produit manquant." }
  }
  if (file.size > 8 * 1024 * 1024) {
    return { ok: false as const, error: "Image trop lourde (max 8 Mo)." }
  }

  const product = await prisma.tritonisShopProduct.findUnique({ where: { id: productId } })
  if (!product) return { ok: false as const, error: "Produit introuvable." }

  const buffer = Buffer.from(await file.arrayBuffer())
  const optimized = await optimizeVehicleImage(buffer, { maxWidth: 1400, quality: 82 })
  const filename = `${productId}-${Date.now().toString(36)}.webp`

  const uploaded = await uploadToBlob(
    filename,
    new Blob([new Uint8Array(optimized.buffer)], { type: "image/webp" }),
    {
      access: "public",
      pathPrefix: BLOB_PREFIX,
      addRandomSuffix: true,
    },
  )

  const lastSort = await getTritonisProductImageMaxSort(productId)

  await createTritonisProductImage({
    productId,
    url: uploaded.url,
    sortOrder: lastSort + 1,
  })

  await syncTritonisShopPrimaryImage(productId)

  revalidateShop()
  revalidatePath(`/admin/tritonis-shop/produits/${productId}`)
  return { ok: true as const, url: uploaded.url }
}

export async function deleteTritonisShopProductImage(imageId: string) {
  await requirePermission("trading:shop:update")
  const image = await getTritonisProductImageById(imageId)
  if (!image) return { ok: false as const, error: "Image introuvable." }

  if (image.url.includes("blob.vercel-storage.com")) {
    try {
      await deleteFromBlob(image.url)
    } catch {
      /* URL déjà absente */
    }
  }

  await deleteTritonisProductImageRow(imageId)
  await syncTritonisShopPrimaryImage(image.productId)

  revalidateShop()
  revalidatePath(`/admin/tritonis-shop/produits/${image.productId}`)
  return { ok: true as const }
}

export async function upsertTritonisShopCategory(formData: FormData) {
  await requirePermission("trading:shop:update")
  const currentSlug = String(formData.get("slug") || "").trim()
  const nameFr = String(formData.get("name_fr") || "").trim()
  const descriptionFr = String(formData.get("description_fr") || "").trim()
  const sortOrder = Number(formData.get("sortOrder") || 0)
  const isActive = formData.get("isActive") === "on" || formData.get("isActive") === "true"
  if (!nameFr) return { ok: false as const, error: "Nom requis." }

  const slug = currentSlug || slugifyShopCategory(nameFr)
  if (!slug) return { ok: false as const, error: "Slug invalide." }

  const parentRaw = String(formData.get("parentSlug") || "").trim()
  const parentSlug = parentRaw && parentRaw !== slug ? parentRaw : null

  if (parentSlug) {
    const parent = await prisma.tritonisShopCategory.findUnique({
      where: { slug: parentSlug },
      select: { slug: true, parentSlug: true },
    })
    if (!parent) return { ok: false as const, error: "Catégorie parente introuvable." }
    if (parent.parentSlug) {
      return { ok: false as const, error: "Deux niveaux maximum : choisissez une catégorie principale." }
    }
    if (currentSlug) {
      const childCount = await prisma.tritonisShopCategory.count({ where: { parentSlug: currentSlug } })
      if (childCount > 0) {
        return {
          ok: false as const,
          error: "Une catégorie qui a des sous-catégories ne peut pas devenir une sous-catégorie.",
        }
      }
    }
  }

  const data = {
    slug,
    name: { fr: nameFr, en: nameFr } as Prisma.InputJsonValue,
    description: descriptionFr ? ({ fr: descriptionFr } as Prisma.InputJsonValue) : undefined,
    sortOrder: Number.isFinite(sortOrder) ? sortOrder : 0,
    isActive,
    parentSlug,
  }

  const existing = await prisma.tritonisShopCategory.findUnique({ where: { slug } })
  if (existing) {
    await prisma.tritonisShopCategory.update({
      where: { slug },
      data: {
        name: data.name,
        description: data.description,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
        parentSlug: data.parentSlug,
      },
    })
  } else {
    await prisma.tritonisShopCategory.create({ data })
  }

  revalidateShop()
  return { ok: true as const }
}

export async function deleteTritonisShopCategory(slug: string) {
  await requirePermission("trading:shop:update")
  const category = await prisma.tritonisShopCategory.findUnique({
    where: { slug },
    include: { _count: { select: { products: true } } },
  })
  if (!category) return { ok: false as const, error: "Catégorie introuvable." }
  if (category._count.products > 0) {
    return { ok: false as const, error: "Déplacez ou supprimez d’abord les produits de cette catégorie." }
  }
  const childCount = await prisma.tritonisShopCategory.count({ where: { parentSlug: slug } })
  if (childCount > 0) {
    return { ok: false as const, error: "Supprimez d’abord les sous-catégories." }
  }

  await prisma.tritonisShopCategory.delete({ where: { slug } })
  revalidateShop()
  return { ok: true as const }
}

function announceHref(raw: string, productId: string | null) {
  const href = raw.trim()
  if (!href) return productId ? `/tritonis-shop/produits/${productId}` : "/tritonis-shop/produits"
  if (href.startsWith("http://") || href.startsWith("https://") || href.startsWith("/")) return href
  return `/${href}`
}

function parseProductIds(formData: FormData) {
  const fromMulti = formData
    .getAll("productIds")
    .map((value) => String(value || "").trim())
    .filter(Boolean)
  if (fromMulti.length) return [...new Set(fromMulti)].slice(0, 4)
  const single = String(formData.get("productId") || "").trim()
  return single ? [single] : []
}

function dealCeiling(prices: number[]) {
  const sorted = [...prices].sort((a, b) => a - b)
  for (const cap of [50, 75, 100, 150]) {
    if (sorted.filter((price) => price <= cap).length >= 3) return cap
  }
  return Math.ceil((sorted[2] ?? sorted.at(-1) ?? 50) / 25) * 25
}

export async function listTritonisShopAdminAnnouncements() {
  await requirePermission("trading:shop:read")
  return findTritonisShopAnnouncements()
}

/** Seed / migration vers le bandeau promo Tritonis (ancien design). */
export async function ensureLiveTritonisShopAnnouncements() {
  await requirePermission("trading:shop:update")
  const existing = await findTritonisShopAnnouncements()
  const looksLikeHtmlAmen = existing.some((row) => {
    const line = typeof row.line === "string" ? row.line : JSON.stringify(row.line ?? "")
    return row.slot === "tile" || /shop-ad/.test(line)
  })
  if (existing.length && !looksLikeHtmlAmen) return { ok: true as const, imported: 0 }

  for (const row of existing) {
    await removeTritonisShopAnnouncement(row.id)
  }

  const products = await prisma.tritonisShopProduct.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: { id: true, name: true, imageUrl: true, price: true, currency: true, categorySlug: true },
  })
  const categories = await prisma.tritonisShopCategory.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
    select: { slug: true, name: true },
  })

  type Draft = {
    tone: string
    href: string
    productIds: string[]
    title: string
    deal: string
    sortOrder: number
  }
  const drafts: Draft[] = []

  if (products.length) {
    const currency = products[0].currency || "CAD"
    const cap = dealCeiling(products.map((product) => product.price))
    const deals = [...products].sort((a, b) => a.price - b.price).filter((product) => product.price <= cap)
    if (deals.length >= 2) {
      drafts.push({
        tone: TRITONIS_PROMO_TONE_COLORS.lavender,
        href: "/tritonis-shop/produits",
        productIds: deals.slice(0, 4).map((product) => product.id),
        title: "Offres du moment",
        deal: `Moins de ${cap} ${currency}`,
        sortOrder: 0,
      })
    }

    for (const cat of categories) {
      const items = products.filter((product) => product.categorySlug === cat.slug)
      if (items.length < 2) continue
      const min = Math.min(...items.map((product) => product.price))
      const name =
        cat.name && typeof cat.name === "object" && cat.name !== null && "fr" in (cat.name as object)
          ? String((cat.name as { fr?: string }).fr || cat.slug)
          : cat.slug
      drafts.push({
        tone: TRITONIS_PROMO_TONE_COLORS[TRITONIS_PROMO_TONES[drafts.length % TRITONIS_PROMO_TONES.length]],
        href: `/tritonis-shop/categories/${cat.slug}`,
        productIds: items.slice(0, 4).map((product) => product.id),
        title: name,
        deal: `À partir de ${min} ${items[0].currency || currency}`,
        sortOrder: drafts.length,
      })
    }

    drafts.push({
      tone: TRITONIS_PROMO_TONE_COLORS.sky,
      href: "/tritonis-shop/produits",
      productIds: products.slice(0, 4).map((product) => product.id),
      title: "Livraison internationale",
      deal: "Suivi inclus à chaque commande",
      sortOrder: drafts.length,
    })
  }

  if (!drafts.length) {
    drafts.push({
      tone: TRITONIS_PROMO_TONE_COLORS.lavender,
      href: "/tritonis-shop/produits",
      productIds: [],
      title: "Bienvenue sur Tritonis Shop",
      deal: "Éditez ce bandeau depuis l’admin",
      sortOrder: 0,
    })
  }

  for (const draft of drafts) {
    const kicker = kickerWithProductIds(draft.productIds)
    const html = composePromoCopyHtml(draft.title, draft.deal)
    await insertTritonisShopAnnouncement({
      id: randomUUID(),
      slot: "slide",
      tone: draft.tone,
      href: draft.href,
      productId: draft.productIds[0] ?? null,
      imageUrl: null,
      kicker: kicker as ShopText,
      title: promoShopText(draft.title),
      line: promoShopText(html),
      cta: promoShopText(""),
      sortOrder: draft.sortOrder,
      isActive: true,
    })
  }

  revalidateShop()
  return { ok: true as const, imported: drafts.length }
}

export async function saveTritonisShopAnnouncement(formData: FormData) {
  const existingId = String(formData.get("id") || "").trim()
  await requirePermission(existingId ? "trading:shop:update" : "trading:shop:create")

  const htmlRaw = String(formData.get("htmlFr") || "").trim()
  const html = sanitizeAnnounceHtml(sanitizeAnnounceMarkup(htmlRaw))
  const plain = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
  if (!plain && !/<img\s/i.test(html)) {
    return { ok: false as const, error: "Le contenu HTML de la publicité est obligatoire." }
  }

  const titleMatch = html.match(/ts-promo-title[^>]*>([\s\S]*?)<\/(?:h1|h2|h3|div|p)>/i)
  const titleFr =
    (titleMatch ? titleMatch[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "") ||
    plain.slice(0, 80) ||
    "Offre"

  const tone = normalizePromoBannerColor(String(formData.get("tone") || ""))
  const productIds = parseProductIds(formData)
  const productId = productIds[0] ?? null
  const href = announceHref(String(formData.get("href") || ""), productId)

  if (productIds.length) {
    const found = await prisma.tritonisShopProduct.findMany({
      where: { id: { in: productIds } },
      select: { id: true },
    })
    if (found.length !== productIds.length) {
      return { ok: false as const, error: "Un ou plusieurs produits liés sont introuvables." }
    }
  }

  const current = existingId ? await findTritonisShopAnnouncement(existingId) : null
  if (existingId && !current) return { ok: false as const, error: "Annonce introuvable." }

  const kicker = kickerWithProductIds(productIds)
  const payload = {
    slot: "slide",
    tone,
    href,
    productId,
    kicker: kicker as ShopText,
    title: promoShopText(titleFr),
    line: promoShopText(html),
    cta: promoShopText(""),
    sortOrder: Number(formData.get("sortOrder") || 0) || 0,
    isActive: formData.get("isActive") === "on" || formData.get("isActive") === "true",
  }

  const id = existingId || randomUUID()
  if (existingId) {
    await updateTritonisShopAnnouncement(existingId, { ...payload, imageUrl: current?.imageUrl ?? null })
  } else {
    await insertTritonisShopAnnouncement({ id, ...payload, imageUrl: null })
  }

  revalidateShop()
  return { ok: true as const, id }
}

export async function deleteTritonisShopAnnouncement(id: string) {
  await requirePermission("trading:shop:delete")
  const row = await findTritonisShopAnnouncement(id)
  if (!row) return { ok: false as const, error: "Annonce introuvable." }
  await removeTritonisShopAnnouncement(id)
  revalidateShop()
  return { ok: true as const }
}

export async function submitTritonisShopAnnouncementForm(formData: FormData) {
  const res = await saveTritonisShopAnnouncement(formData)
  if (!res.ok) throw new Error(res.error)
  redirect("/admin/tritonis-shop/annonces")
}

export async function deleteTritonisShopAnnouncementForm(formData: FormData) {
  const id = String(formData.get("id") || "").trim()
  if (!id) return
  const res = await deleteTritonisShopAnnouncement(id)
  if (!res.ok) throw new Error(res.error)
  redirect("/admin/tritonis-shop/annonces")
}
