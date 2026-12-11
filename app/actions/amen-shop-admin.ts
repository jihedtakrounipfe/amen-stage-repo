"use server"

import { randomUUID } from "crypto"
import { revalidatePath, revalidateTag } from "next/cache"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { requirePermission } from "@/lib/rbac"
import { deleteFromBlob, uploadToBlob } from "@/lib/vercel-blob"
import { optimizeVehicleImage } from "@/lib/optimize-image"
import { slugifyShopId } from "@/lib/shop-slug"
import type { ShopText } from "@/lib/amen-shop-catalog"
import { shopProductInternalPath } from "@/lib/amen-shop-catalog"
import {
  buildShopHomeShowcase,
  liveShowcaseToAnnouncementDrafts,
  persistAdHtml,
  pickShowcaseProducts,
  sanitizeAnnounceHtml,
  announceHtmlPlain,
  textsFromAdHtml,
} from "@/lib/amen-shop-announce"
import { sanitizeAnnounceMarkup } from "@/lib/article-html"
import { getShopCatalog } from "@/lib/shop-catalog-server"
import {
  findShopAnnouncement,
  findShopAnnouncements,
  insertShopAnnouncement,
  removeShopAnnouncement,
  updateShopAnnouncement,
} from "@/lib/amen-shop-announce-store"

const BLOB_PREFIX = "AMEN_ENT/shop/products"
const ANNOUNCE_BLOB_PREFIX = "AMEN_ENT/shop/announcements"

function shopText(fr: string, en?: string, ar?: string): ShopText {
  const french = fr.trim()
  return {
    fr: french,
    en: (en || french).trim(),
    ar: (ar || french).trim(),
  }
}

function shopHtml(fr: string, en?: string, ar?: string): ShopText {
  const french = sanitizeAnnounceHtml(sanitizeAnnounceMarkup(fr))
  return {
    fr: french,
    en: sanitizeAnnounceHtml(sanitizeAnnounceMarkup(en || french)),
    ar: sanitizeAnnounceHtml(sanitizeAnnounceMarkup(ar || french)),
  }
}

function revalidateShop() {
  revalidateTag("amen-shop-catalog")
  revalidatePath("/gros", "layout")
  revalidatePath("/shop", "layout")
  revalidatePath("/admin/gros")
  revalidatePath("/admin/gros/produits")
  revalidatePath("/admin/gros/detail")
  revalidatePath("/admin/gros/detail/produits")
  revalidatePath("/admin/gros/categories")
  revalidatePath("/admin/gros/annonces")
  revalidatePath("/admin/gros/detail/avis")
  revalidatePath("/admin/gros/demandes")
  revalidatePath("/admin/gros/detail/commandes")
}

export type ShopAdminChannel = "wholesale" | "retail"

function productsAdminBase(channel: ShopAdminChannel) {
  return channel === "retail" ? "/admin/gros/detail/produits" : "/admin/gros/produits"
}

export async function listAdminShopProducts(channel?: ShopAdminChannel) {
  await requirePermission("amen:gros:read")
  return prisma.amenShopProduct.findMany({
    where: channel ? { channel } : undefined,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    include: { category: { select: { name: true, slug: true } } },
  })
}

export async function getAdminShopProduct(id: string) {
  await requirePermission("amen:gros:read")
  const [product, images] = await Promise.all([
    prisma.amenShopProduct.findUnique({ where: { id } }),
    prisma.shopProductImage.findMany({
      where: { productId: id },
      orderBy: { sortOrder: "asc" },
    }),
  ])
  return { product, images }
}

export async function listAdminShopCategories() {
  await requirePermission("amen:gros:read")
  const rows = await prisma.amenShopCategory.findMany({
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

export async function saveShopProduct(formData: FormData) {
  const existingId = String(formData.get("id") || "").trim()
  await requirePermission(existingId ? "amen:gros:update" : "amen:gros:create")

  const nameFr = String(formData.get("nameFr") || "").trim()
  if (!nameFr) return { ok: false as const, error: "Le nom est obligatoire." }

  let id = existingId || slugifyShopId(String(formData.get("newId") || "").trim() || nameFr)
  if (!id) return { ok: false as const, error: "Identifiant invalide." }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    return { ok: false as const, error: "Identifiant invalide (lettres minuscules, chiffres et tirets)." }
  }

  const lockedChannel = String(formData.get("channel") || "").trim()
  const channel: ShopAdminChannel =
    lockedChannel === "wholesale" ? "wholesale" : lockedChannel === "retail" ? "retail" : "retail"

  if (!existingId) {
    const clash = await prisma.amenShopProduct.findUnique({ where: { id } })
    if (clash) return { ok: false as const, error: "Cet identifiant produit existe déjà." }
  } else {
    const existing = await prisma.amenShopProduct.findUnique({ where: { id: existingId } })
    if (existing && existing.channel !== channel) {
      return { ok: false as const, error: "Ce produit n’appartient pas à ce canal." }
    }
  }

  const categorySlug = String(formData.get("categorySlug") || "").trim()
  if (!categorySlug) return { ok: false as const, error: "Choisissez une catégorie." }

  const data = {
    categorySlug,
    channel,
    kind: String(formData.get("kind") || "").trim() || null,
    name: shopText(nameFr, String(formData.get("nameEn") || ""), String(formData.get("nameAr") || "")),
    description: shopText(
      String(formData.get("descriptionFr") || ""),
      String(formData.get("descriptionEn") || ""),
      String(formData.get("descriptionAr") || ""),
    ),
    spec: shopText(
      String(formData.get("specFr") || ""),
      String(formData.get("specEn") || ""),
      String(formData.get("specAr") || ""),
    ),
    specs: parseSpecs(String(formData.get("specs") || "")),
    moq: Math.max(1, Number(formData.get("moq") || 1) || 1),
    priceTnd: Math.max(0, Number(formData.get("priceTnd") || 0) || 0),
    isActive: formData.get("isActive") === "on" || formData.get("isActive") === "true",
    sortOrder: Number(formData.get("sortOrder") || 0) || 0,
  }

  await prisma.amenShopProduct.upsert({
    where: { id },
    update: data,
    create: { id, ...data },
  })

  revalidateShop()
  revalidatePath(`${productsAdminBase(channel)}/${id}`)
  return { ok: true as const, id, channel }
}

function parseSpecs(raw: string): { label: ShopText; value: ShopText }[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [label, ...rest] = line.split(":")
      const value = rest.join(":").trim() || label
      return { label: shopText(label.trim()), value: shopText(value) }
    })
}

export async function deleteShopProduct(id: string) {
  await requirePermission("amen:gros:delete")
  await prisma.shopProductImage.deleteMany({ where: { productId: id } })
  await prisma.shopProductReview.deleteMany({ where: { productId: id } })
  await prisma.amenShopProduct.delete({ where: { id } })
  revalidateShop()
  return { ok: true as const }
}

export async function uploadShopProductImage(formData: FormData) {
  await requirePermission("amen:gros:update")
  const productId = String(formData.get("productId") || "").trim()
  const file = formData.get("file")
  if (!productId || !(file instanceof File) || file.size < 1) {
    return { ok: false as const, error: "Fichier ou produit manquant." }
  }
  if (file.size > 8 * 1024 * 1024) {
    return { ok: false as const, error: "Image trop lourde (max 8 Mo)." }
  }

  const product = await prisma.amenShopProduct.findUnique({ where: { id: productId } })
  if (!product) return { ok: false as const, error: "Produit introuvable." }

  const buffer = Buffer.from(await file.arrayBuffer())
  const optimized = await optimizeVehicleImage(buffer, { maxWidth: 1400, quality: 82 })
  const filename = `${productId}-${Date.now().toString(36)}.webp`
  const uploaded = await uploadToBlob(filename, new Blob([new Uint8Array(optimized.buffer)], { type: "image/webp" }), {
    access: "public",
    pathPrefix: BLOB_PREFIX,
    addRandomSuffix: true,
  })

  const last = await prisma.shopProductImage.findFirst({
    where: { productId },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  })

  await prisma.shopProductImage.create({
    data: {
      productId,
      url: uploaded.url,
      sortOrder: (last?.sortOrder ?? -1) + 1,
    },
  })

  revalidateShop()
  const base = productsAdminBase(product.channel as ShopAdminChannel)
  revalidatePath(`${base}/${productId}`)
  return { ok: true as const, url: uploaded.url }
}

export async function deleteShopProductImage(imageId: string) {
  await requirePermission("amen:gros:update")
  const image = await prisma.shopProductImage.findUnique({ where: { id: imageId } })
  if (!image) return { ok: false as const, error: "Image introuvable." }

  try {
    await deleteFromBlob(image.url)
  } catch {
    /* URL locale ou déjà supprimée */
  }

  await prisma.shopProductImage.delete({ where: { id: imageId } })
  const product = await prisma.amenShopProduct.findUnique({
    where: { id: image.productId },
    select: { channel: true },
  })
  revalidateShop()
  if (product) {
    revalidatePath(`${productsAdminBase(product.channel as ShopAdminChannel)}/${image.productId}`)
  }
  return { ok: true as const }
}

export async function saveShopCategory(formData: FormData) {
  await requirePermission("amen:gros:update")
  const existingSlug = String(formData.get("slug") || "").trim()
  const nameFr = String(formData.get("nameFr") || "").trim()
  if (!nameFr) return { ok: false as const, error: "Le nom est obligatoire." }

  const slug = existingSlug || slugifyShopId(nameFr)
  if (!slug) return { ok: false as const, error: "Slug invalide." }

  const parentRaw = String(formData.get("parentSlug") || "").trim()
  const parentSlug = parentRaw && parentRaw !== slug ? parentRaw : null

  if (parentSlug) {
    const parent = await prisma.amenShopCategory.findUnique({
      where: { slug: parentSlug },
      select: { slug: true, parentSlug: true },
    })
    if (!parent) return { ok: false as const, error: "Catégorie parente introuvable." }
    if (parent.parentSlug) {
      return { ok: false as const, error: "Deux niveaux maximum : choisissez une catégorie principale." }
    }
    if (existingSlug) {
      const childCount = await prisma.amenShopCategory.count({ where: { parentSlug: existingSlug } })
      if (childCount > 0) {
        return {
          ok: false as const,
          error: "Une catégorie qui a des sous-catégories ne peut pas devenir une sous-catégorie.",
        }
      }
    }
  }

  const itemsFr = String(formData.get("itemsFr") || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((fr) => shopText(fr))

  const data = {
    icon: String(formData.get("icon") || "phone"),
    name: shopText(nameFr, String(formData.get("nameEn") || ""), String(formData.get("nameAr") || "")),
    tagline: shopText(
      String(formData.get("taglineFr") || ""),
      String(formData.get("taglineEn") || ""),
      String(formData.get("taglineAr") || ""),
    ),
    description: shopText(
      String(formData.get("descriptionFr") || ""),
      String(formData.get("descriptionEn") || ""),
      String(formData.get("descriptionAr") || ""),
    ),
    items: itemsFr,
    origins: [shopText("Worldwide", "Worldwide", "عالمي")],
    moq: shopText(String(formData.get("moqFr") || "Sur devis")),
    leadTime: shopText(String(formData.get("leadTimeFr") || "3 à 6 semaines")),
    sortOrder: Number(formData.get("sortOrder") || 0) || 0,
    isActive: formData.get("isActive") === "on" || formData.get("isActive") === "true",
    parentSlug,
  }

  await prisma.amenShopCategory.upsert({
    where: { slug },
    update: data,
    create: { slug, ...data },
  })

  revalidateShop()
  return { ok: true as const, slug }
}

export async function deleteShopCategory(slug: string) {
  await requirePermission("amen:gros:delete")
  const category = await prisma.amenShopCategory.findUnique({
    where: { slug },
    include: { _count: { select: { products: true } } },
  })
  if (!category) return { ok: false as const, error: "Catégorie introuvable." }
  if (category._count.products > 0) {
    return { ok: false as const, error: "Déplacez ou supprimez d’abord les produits de cette catégorie." }
  }
  const childCount = await prisma.amenShopCategory.count({ where: { parentSlug: slug } })
  if (childCount > 0) {
    return { ok: false as const, error: "Supprimez d’abord les sous-catégories." }
  }

  await prisma.amenShopCategory.delete({ where: { slug } })
  revalidateShop()
  return { ok: true as const }
}

export async function setShopReviewActive(id: string, isActive: boolean) {
  await requirePermission("amen:gros:update")
  await prisma.shopProductReview.update({ where: { id }, data: { isActive } })
  revalidateShop()
  revalidatePath("/admin/gros/detail/avis")
  return { ok: true as const }
}

export async function deleteShopReview(id: string) {
  await requirePermission("amen:gros:delete")
  await prisma.shopProductReview.delete({ where: { id } })
  revalidateShop()
  revalidatePath("/admin/gros/detail/avis")
  return { ok: true as const }
}

export async function listAdminShopReviews() {
  await requirePermission("amen:gros:read")
  return prisma.shopProductReview.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  })
}

export async function setShopRequestStatus(id: string, status: string) {
  await requirePermission("amen:gros:update")
  const allowed = new Set(["NEW", "PROCESSED", "CONVERTED", "ARCHIVED"])
  if (!allowed.has(status)) return { ok: false as const, error: "Statut invalide." }

  const previous = await prisma.quoteRequest.findUnique({ where: { id } })
  if (!previous || previous.source !== "amen_shop") {
    return { ok: false as const, error: "Demande introuvable." }
  }

  const { cartItemsFromMetadata, consumeShopCart, releaseShopCart } = await import(
    "@/lib/ops/shop-stock"
  )
  const items = cartItemsFromMetadata(previous.metadata)

  try {
    if (status === "ARCHIVED" && previous.status !== "ARCHIVED" && previous.status !== "CONVERTED" && items.length) {
      await releaseShopCart(items, `shop-release:${id}`)
    }
    if (status === "CONVERTED" && previous.status !== "CONVERTED" && items.length) {
      const { locationId, lines } = await consumeShopCart(items, `shop-sale:${id}`)
      const { createSale } = await import("@/lib/ops/service")
      const { getOpsContext } = await import("@/lib/ops/context")
      const ctx = await getOpsContext()
      const saleLines = []
      for (const line of lines) {
        const product = await prisma.opsProduct.findUnique({ where: { id: line.opsProductId } })
        if (!product) continue
        saleLines.push({
          productId: product.id,
          label: product.name,
          qty: line.qty,
          unitHtMillimes: product.sellMillimes,
        })
      }
      if (saleLines.length) {
        await createSale(
          {
            kind: "INVOICE",
            activity: "DETAIL",
            locationId,
            note: `Commande Amen Shop ${id}`,
            idempotencyKey: `shop-converted:${id}`,
            skipStock: true,
            lines: saleLines,
            payments: [],
          },
          ctx,
        )
      }
    }
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.message : "Stock / vente impossible" }
  }

  const row = await prisma.quoteRequest.update({
    where: { id },
    data: {
      status,
      processedAt: status === "NEW" ? null : new Date(),
    },
  })

  if (row.amenShopCustomerId && previous.status !== status) {
    const { notifyAmenShopCustomerAboutRequest, REQUEST_STATUS_LABELS } = await import(
      "@/lib/amen-shop-notifications"
    )
    const label = REQUEST_STATUS_LABELS[status] || status
    await notifyAmenShopCustomerAboutRequest({
      customerId: row.amenShopCustomerId,
      email: row.email,
      name: row.name,
      requestId: row.id,
      type: "REQUEST_STATUS",
      title: `Statut mis à jour : ${label}`,
      body: `Votre demande Amen Shop est maintenant « ${label} ».`,
    })
  }

  revalidatePath("/admin/gros/demandes")
  revalidatePath("/admin/gros/detail/commandes")
  revalidatePath("/admin/gros")
  revalidatePath("/admin/gros/detail")
  revalidatePath("/gros/compte")
  revalidatePath("/gros/compte/demandes")
  revalidatePath("/gros/compte/notifications")
  revalidatePath("/ops/stock")
  revalidatePath("/ops/detail")
  revalidatePath("/ops/ventes")
  return { ok: true as const }
}

export async function replyShopRequest(formData: FormData) {
  await requirePermission("amen:gros:update")
  const id = String(formData.get("id") || "").trim()
  const reply = String(formData.get("reply") || "").trim()
  if (!id) return { ok: false as const, error: "Demande manquante." }
  if (!reply) return { ok: false as const, error: "Écrivez une réponse." }

  const previous = await prisma.quoteRequest.findUnique({ where: { id } })
  if (!previous || previous.source !== "amen_shop") {
    return { ok: false as const, error: "Demande introuvable." }
  }

  const row = await prisma.quoteRequest.update({
    where: { id },
    data: {
      adminReply: reply,
      repliedAt: new Date(),
      status: previous.status === "NEW" ? "PROCESSED" : previous.status,
      processedAt: previous.processedAt || new Date(),
    },
  })

  if (row.amenShopCustomerId) {
    const { notifyAmenShopCustomerAboutRequest } = await import("@/lib/amen-shop-notifications")
    await notifyAmenShopCustomerAboutRequest({
      customerId: row.amenShopCustomerId,
      email: row.email,
      name: row.name,
      requestId: row.id,
      type: "REQUEST_REPLY",
      title: "Réponse à votre demande",
      body: reply,
    })
  }

  revalidatePath("/admin/gros/demandes")
  revalidatePath("/admin/gros/detail/commandes")
  revalidatePath("/gros/compte")
  revalidatePath("/gros/compte/demandes")
  revalidatePath("/gros/compte/notifications")
  return { ok: true as const }
}

const ANNOUNCE_SLOTS = new Set(["slide", "tile"])
const ANNOUNCE_TONES = new Set(["tws", "tv", "retail", "sourcing", "qualite", "promo", "rdv", "nouveau", "demande"])

function announceHref(raw: string, productId: string | null) {
  const href = raw.trim()
  if (!href) return productId ? `/gros/produits/${productId}` : "/gros"
  if (href.startsWith("http://") || href.startsWith("https://") || href.startsWith("/")) return href
  return `/${href}`
}

async function uploadAnnounceImage(file: File, id: string) {
  if (file.size > 8 * 1024 * 1024) {
    throw new Error("Image trop lourde (max 8 Mo).")
  }
  const buffer = Buffer.from(await file.arrayBuffer())
  const optimized = await optimizeVehicleImage(buffer, { maxWidth: 1400, quality: 82 })
  const filename = `${id}-${Date.now().toString(36)}.webp`
  const uploaded = await uploadToBlob(filename, new Blob([new Uint8Array(optimized.buffer)], { type: "image/webp" }), {
    access: "public",
    pathPrefix: ANNOUNCE_BLOB_PREFIX,
    addRandomSuffix: true,
  })
  return uploaded.url
}

export async function listAdminShopAnnouncements() {
  await requirePermission("amen:gros:read")
  return findShopAnnouncements()
}

export async function ensureLiveShopAnnouncements() {
  await requirePermission("amen:gros:create")
  const existing = await findShopAnnouncements()
  if (existing.length) return { ok: true as const, imported: 0 }

  const catalog = await getShopCatalog()
  const showcase = buildShopHomeShowcase({
    products: pickShowcaseProducts(catalog.categories, catalog.products),
    productHref: shopProductInternalPath,
    contactHref: "/gros/contact",
  })
  const drafts = liveShowcaseToAnnouncementDrafts(showcase)
  for (const draft of drafts) {
    await insertShopAnnouncement({ id: randomUUID(), ...draft })
  }
  revalidateShop()
  return { ok: true as const, imported: drafts.length }
}

export async function saveShopAnnouncement(formData: FormData) {
  const existingId = String(formData.get("id") || "").trim()
  await requirePermission(existingId ? "amen:gros:update" : "amen:gros:create")

  const htmlFr = String(formData.get("htmlFr") || "")
  if (!announceHtmlPlain(htmlFr) && !/<img\s/i.test(htmlFr)) {
    return { ok: false as const, error: "La publicité (HTML) est obligatoire." }
  }

  const slot = String(formData.get("slot") || "slide").trim()
  if (!ANNOUNCE_SLOTS.has(slot)) return { ok: false as const, error: "Emplacement invalide." }

  const toneRaw = String(formData.get("tone") || "").trim()
  const tone = ANNOUNCE_TONES.has(toneRaw) ? toneRaw : slot === "tile" ? "promo" : "tws"
  const productId = String(formData.get("productId") || "").trim() || null
  const href = announceHref(String(formData.get("href") || ""), productId)

  if (productId) {
    const product = await prisma.amenShopProduct.findUnique({ where: { id: productId }, select: { id: true } })
    if (!product) return { ok: false as const, error: "Produit lié introuvable." }
  }

  const current = existingId ? await findShopAnnouncement(existingId) : null
  if (existingId && !current) return { ok: false as const, error: "Annonce introuvable." }

  let imageUrl = current?.imageUrl ?? null
  const clearImage = formData.get("clearImage") === "on"
  const file = formData.get("image")
  let replaceImage = false
  if (file instanceof File && file.size > 0) {
    try {
      imageUrl = await uploadAnnounceImage(file, existingId || "annonce")
      replaceImage = true
      if (current?.imageUrl) {
        try {
          await deleteFromBlob(current.imageUrl)
        } catch {
          /* ignore */
        }
      }
    } catch (error) {
      return { ok: false as const, error: error instanceof Error ? error.message : "Upload image impossible." }
    }
  } else if (clearImage) {
    if (current?.imageUrl) {
      try {
        await deleteFromBlob(current.imageUrl)
      } catch {
        /* ignore */
      }
    }
    imageUrl = null
  }

  const html = shopHtml(
    persistAdHtml(htmlFr, slot, imageUrl, replaceImage),
    persistAdHtml(String(formData.get("htmlEn") || ""), slot, imageUrl, replaceImage),
    persistAdHtml(String(formData.get("htmlAr") || ""), slot, imageUrl, replaceImage),
  )
  const texts = textsFromAdHtml(html)

  const payload = {
    slot,
    tone,
    href,
    productId,
    kicker: shopText(texts.kicker.fr, texts.kicker.en, texts.kicker.ar),
    title: shopText(texts.title.fr, texts.title.en, texts.title.ar),
    line: html,
    cta: shopText(texts.cta.fr, texts.cta.en, texts.cta.ar),
    sortOrder: Number(formData.get("sortOrder") || 0) || 0,
    isActive: formData.get("isActive") === "on" || formData.get("isActive") === "true",
  }

  const id = existingId || randomUUID()
  if (existingId) {
    await updateShopAnnouncement(existingId, { ...payload, imageUrl })
  } else {
    await insertShopAnnouncement({ id, ...payload, imageUrl })
  }

  revalidateShop()
  return { ok: true as const, id }
}

export async function deleteShopAnnouncement(id: string) {
  await requirePermission("amen:gros:delete")
  const row = await findShopAnnouncement(id)
  if (!row) return { ok: false as const, error: "Annonce introuvable." }
  if (row.imageUrl) {
    try {
      await deleteFromBlob(row.imageUrl)
    } catch {
      /* ignore */
    }
  }
  await removeShopAnnouncement(id)
  revalidateShop()
  return { ok: true as const }
}

export async function submitShopAnnouncementForm(formData: FormData) {
  const res = await saveShopAnnouncement(formData)
  if (!res.ok) throw new Error(res.error)
  redirect("/admin/gros/annonces")
}

export async function deleteShopAnnouncementForm(formData: FormData) {
  const id = String(formData.get("id") || "").trim()
  if (!id) return
  const res = await deleteShopAnnouncement(id)
  if (!res.ok) throw new Error(res.error)
  redirect("/admin/gros/annonces")
}
