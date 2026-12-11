"use server"

import bcrypt from "bcryptjs"
import { revalidatePath, revalidateTag } from "next/cache"
import { headers } from "next/headers"
import { prisma } from "@/lib/prisma"
import { forwardedClientIp, guardedLogin, LOGIN_LOCKED_MESSAGE, scopedThrottleKeys } from "@/lib/appsec-login-guard"
import {
  clearCustomerCookie,
  getCartSessionId,
  getCustomerSession,
  setCustomerCookie,
} from "@/lib/tritonis-shop-customer"
import { loadCartLines, mapCartForUi, mergeGuestCartIntoCustomer } from "@/lib/tritonis-shop-store"
import { nextOrderNumber, nextTrackingNumber, shippingFeeFor } from "@/lib/tritonis-shop-commerce"
import { TRITONIS_SHOP_CATALOG_TAG } from "@/lib/tritonis-shop-catalog"
import type { TritonisShopPaymentMethod } from "@prisma/client"

async function attachGuestOrders(customerId: string, email: string) {
  await prisma.tritonisShopOrder.updateMany({
    where: { email, customerId: null },
    data: { customerId },
  })
}

function revalidateStore() {
  revalidateTag(TRITONIS_SHOP_CATALOG_TAG)
  revalidatePath("/tritonis-shop")
  revalidatePath("/tritonis-shop/panier")
  revalidatePath("/tritonis-shop/checkout")
  revalidatePath("/tritonis-shop/compte")
  revalidatePath("/admin/tritonis-shop")
}

export async function registerShopCustomer(formData: FormData) {
  const name = String(formData.get("name") || "").trim()
  const email = String(formData.get("email") || "").trim().toLowerCase()
  const phone = String(formData.get("phone") || "").trim() || null
  const password = String(formData.get("password") || "")
  if (!name || !email || password.length < 8) {
    return { ok: false as const, error: "Nom, e-mail et mot de passe (8 caractères min.) requis." }
  }
  const exists = await prisma.tritonisShopCustomer.findUnique({ where: { email } })
  if (exists) return { ok: false as const, error: "Un compte existe déjà avec cet e-mail." }

  const customer = await prisma.tritonisShopCustomer.create({
    data: {
      name,
      email,
      phone,
      passwordHash: await bcrypt.hash(password, 10),
    },
  })
  await setCustomerCookie({ sub: customer.id, email: customer.email, name: customer.name })
  const sid = await getCartSessionId()
  if (sid) await mergeGuestCartIntoCustomer(sid, customer.id)
  await attachGuestOrders(customer.id, customer.email)
  revalidateStore()
  return { ok: true as const }
}

export async function loginShopCustomer(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase()
  const password = String(formData.get("password") || "")
  const requestHeaders = await headers()
  const ip = forwardedClientIp(requestHeaders.get("x-forwarded-for"), requestHeaders.get("x-real-ip"))
  const attempt = await guardedLogin(scopedThrottleKeys("tritonis-shop", email, ip), async () => {
    const found = await prisma.tritonisShopCustomer.findUnique({ where: { email } })
    if (!found) return null
    return (await bcrypt.compare(password, found.passwordHash)) ? found : null
  })
  if (attempt.status === "locked") return { ok: false as const, error: LOGIN_LOCKED_MESSAGE }
  if (attempt.status !== "ok") return { ok: false as const, error: "E-mail ou mot de passe incorrect." }
  const customer = attempt.value
  await setCustomerCookie({ sub: customer.id, email: customer.email, name: customer.name })
  const sid = await getCartSessionId()
  if (sid) await mergeGuestCartIntoCustomer(sid, customer.id)
  await attachGuestOrders(customer.id, customer.email)
  revalidateStore()
  return { ok: true as const }
}

export async function logoutShopCustomer() {
  await clearCustomerCookie()
  revalidateStore()
  return { ok: true as const }
}

export async function updateShopProfile(formData: FormData) {
  const session = await getCustomerSession()
  if (!session) return { ok: false as const, error: "Connectez-vous." }
  const name = String(formData.get("name") || "").trim()
  const phone = String(formData.get("phone") || "").trim() || null
  if (!name) return { ok: false as const, error: "Le nom est requis." }
  const customer = await prisma.tritonisShopCustomer.update({
    where: { id: session.id },
    data: { name, phone },
  })
  await setCustomerCookie({ sub: customer.id, email: customer.email, name: customer.name })
  revalidateStore()
  return { ok: true as const }
}

export async function saveShopAddress(formData: FormData) {
  const session = await getCustomerSession()
  if (!session) return { ok: false as const, error: "Connectez-vous." }
  const id = String(formData.get("id") || "").trim()
  const data = {
    label: String(formData.get("label") || "").trim() || "Domicile",
    fullName: String(formData.get("fullName") || "").trim(),
    phone: String(formData.get("phone") || "").trim(),
    line1: String(formData.get("line1") || "").trim(),
    line2: String(formData.get("line2") || "").trim() || null,
    city: String(formData.get("city") || "").trim(),
    region: String(formData.get("region") || "").trim() || null,
    postalCode: String(formData.get("postalCode") || "").trim(),
    country: String(formData.get("country") || "Canada").trim() || "Canada",
    isDefault: formData.get("isDefault") === "on",
  }
  if (!data.fullName || !data.phone || !data.line1 || !data.city || !data.postalCode) {
    return { ok: false as const, error: "Adresse incomplète." }
  }
  if (data.isDefault) {
    await prisma.tritonisShopAddress.updateMany({
      where: { customerId: session.id },
      data: { isDefault: false },
    })
  }
  if (id) {
    await prisma.tritonisShopAddress.updateMany({
      where: { id, customerId: session.id },
      data,
    })
  } else {
    await prisma.tritonisShopAddress.create({
      data: { ...data, customerId: session.id },
    })
  }
  revalidateStore()
  return { ok: true as const }
}

export async function deleteShopAddress(addressId: string) {
  const session = await getCustomerSession()
  if (!session) return { ok: false as const, error: "Connectez-vous." }
  await prisma.tritonisShopAddress.deleteMany({ where: { id: addressId, customerId: session.id } })
  revalidateStore()
  return { ok: true as const }
}

export async function getShopCart(locale = "fr") {
  const session = await getCustomerSession()
  const sid = await getCartSessionId()
  const lines = await loadCartLines(
    session ? { customerId: session.id } : { sessionId: sid },
  )
  const items = mapCartForUi(lines, locale)
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const count = items.reduce((sum, item) => sum + item.quantity, 0)
  return { items, subtotal, count, currency: items[0]?.currency || "CAD" }
}

export async function addToShopCart(productId: string, quantity = 1) {
  const product = await prisma.tritonisShopProduct.findUnique({ where: { id: productId } })
  if (!product || !product.isActive) return { ok: false as const, error: "Produit indisponible." }
  const qty = Math.min(99, Math.max(1, Math.floor(quantity)))
  if (product.stockQty < qty) return { ok: false as const, error: "Stock insuffisant." }

  const customer = await getCustomerSession()
  const sid = customer ? null : await getCartSessionId(true)

  const existing = await prisma.tritonisShopCartItem.findFirst({
    where: customer
      ? { customerId: customer.id, productId }
      : { sessionId: sid || undefined, customerId: null, productId },
  })
  const nextQty = (existing?.quantity || 0) + qty
  if (nextQty > product.stockQty) return { ok: false as const, error: "Stock insuffisant." }

  if (existing) {
    await prisma.tritonisShopCartItem.update({
      where: { id: existing.id },
      data: { quantity: nextQty },
    })
  } else {
    await prisma.tritonisShopCartItem.create({
      data: {
        productId,
        quantity: qty,
        customerId: customer?.id,
        sessionId: customer ? null : sid,
      },
    })
  }
  revalidateStore()
  const cart = await getShopCart()
  return { ok: true as const, count: cart.count }
}

export async function updateShopCartItem(itemId: string, quantity: number) {
  const qty = Math.floor(quantity)
  const customer = await getCustomerSession()
  const sid = await getCartSessionId()
  const item = await prisma.tritonisShopCartItem.findFirst({
    where: {
      id: itemId,
      ...(customer ? { customerId: customer.id } : { sessionId: sid || undefined, customerId: null }),
    },
    include: { product: true },
  })
  if (!item) return { ok: false as const, error: "Ligne introuvable." }
  if (qty <= 0) {
    await prisma.tritonisShopCartItem.delete({ where: { id: item.id } })
  } else {
    if (qty > item.product.stockQty) return { ok: false as const, error: "Stock insuffisant." }
    await prisma.tritonisShopCartItem.update({ where: { id: item.id }, data: { quantity: qty } })
  }
  revalidateStore()
  return { ok: true as const }
}

export async function toggleShopWishlist(productId: string) {
  const session = await getCustomerSession()
  if (!session) return { ok: false as const, error: "Connectez-vous pour enregistrer un favori." }
  const existing = await prisma.tritonisShopWishlistItem.findUnique({
    where: { customerId_productId: { customerId: session.id, productId } },
  })
  if (existing) {
    await prisma.tritonisShopWishlistItem.delete({ where: { id: existing.id } })
    revalidateStore()
    return { ok: true as const, saved: false }
  }
  await prisma.tritonisShopWishlistItem.create({ data: { customerId: session.id, productId } })
  revalidateStore()
  return { ok: true as const, saved: true }
}

export async function placeShopOrder(formData: FormData) {
  const locale = String(formData.get("locale") || "fr")
  const customer = await getCustomerSession()
  if (!customer) {
    return { ok: false as const, error: "Connectez-vous pour valider la commande." }
  }
  const lines = await loadCartLines({ customerId: customer.id })
  const items = mapCartForUi(lines, locale)
  if (!items.length) return { ok: false as const, error: "Votre panier est vide." }

  const email = String(formData.get("email") || customer.email || "").trim().toLowerCase()
  const fullName = String(formData.get("fullName") || "").trim()
  const phone = String(formData.get("phone") || "").trim()
  const shippingName = String(formData.get("shippingName") || fullName).trim()
  const shippingPhone = String(formData.get("shippingPhone") || phone).trim()
  const shippingLine1 = String(formData.get("shippingLine1") || "").trim()
  const shippingLine2 = String(formData.get("shippingLine2") || "").trim() || null
  const shippingCity = String(formData.get("shippingCity") || "").trim()
  const shippingRegion = String(formData.get("shippingRegion") || "").trim() || null
  const shippingPostal = String(formData.get("shippingPostal") || "").trim()
  const shippingCountry = String(formData.get("shippingCountry") || "Canada").trim() || "Canada"
  const notes = String(formData.get("notes") || "").trim() || null
  const paymentMethod = "TRANSFER" as TritonisShopPaymentMethod

  if (!email || !fullName || !phone || !shippingLine1 || !shippingCity || !shippingPostal) {
    return { ok: false as const, error: "Complétez vos coordonnées et l’adresse de livraison." }
  }

  for (const item of items) {
    const product = await prisma.tritonisShopProduct.findUnique({ where: { id: item.productId } })
    if (!product || !product.isActive || product.stockQty < item.quantity) {
      return { ok: false as const, error: `Stock insuffisant pour ${item.name}.` }
    }
  }

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const shippingFee = shippingFeeFor(shippingCountry, subtotal)
  const total = Math.round((subtotal + shippingFee) * 100) / 100
  const currency = items[0]?.currency || "CAD"

  let number = nextOrderNumber()
  for (let i = 0; i < 6; i += 1) {
    const clash = await prisma.tritonisShopOrder.findUnique({ where: { number } })
    if (!clash) break
    number = nextOrderNumber()
  }

  const trackingNumber = nextTrackingNumber()

  const order = await prisma.$transaction(async (tx) => {
    const created = await tx.tritonisShopOrder.create({
      data: {
        number,
        customerId: customer.id,
        email,
        fullName,
        phone,
        shippingName,
        shippingPhone,
        shippingLine1,
        shippingLine2,
        shippingCity,
        shippingRegion,
        shippingPostal,
        shippingCountry,
        paymentMethod,
        subtotal,
        shippingFee,
        total,
        currency,
        notes,
        items: {
          create: items.map((item) => ({
            productId: item.productId,
            name: item.name,
            unitPrice: item.price,
            quantity: item.quantity,
            imageUrl: item.imageUrl,
          })),
        },
        shipment: {
          create: {
            trackingNumber,
            events: {
              create: {
                status: "PENDING",
                message: "Commande reçue. Confirmation sous 24 h.",
              },
            },
          },
        },
      },
    })

    for (const item of items) {
      await tx.tritonisShopProduct.update({
        where: { id: item.productId },
        data: { stockQty: { decrement: item.quantity } },
      })
    }

    await tx.tritonisShopCartItem.deleteMany({ where: { customerId: customer.id } })

    return created
  })

  if (formData.get("saveAddress") === "on") {
    const addr = new FormData()
    addr.set("fullName", shippingName)
    addr.set("phone", shippingPhone)
    addr.set("line1", shippingLine1)
    if (shippingLine2) addr.set("line2", shippingLine2)
    addr.set("city", shippingCity)
    if (shippingRegion) addr.set("region", shippingRegion)
    addr.set("postalCode", shippingPostal)
    addr.set("country", shippingCountry)
    addr.set("isDefault", "on")
    await saveShopAddress(addr)
  }

  revalidateStore()
  return { ok: true as const, orderId: order.id, number: order.number, trackingNumber }
}

export async function trackShopShipment(trackingNumber: string) {
  const code = trackingNumber.trim().toUpperCase()
  if (!code) return null
  return prisma.tritonisShopShipment.findUnique({
    where: { trackingNumber: code },
    include: {
      order: { select: { number: true, status: true, fullName: true, shippingCity: true, shippingCountry: true } },
      events: { orderBy: { createdAt: "asc" } },
    },
  })
}

const ISSUE_TOPICS = new Set(["order", "shipping", "product", "payment", "account", "site", "other"])

export async function reportShopIssue(formData: FormData) {
  if (String(formData.get("website") || "").trim()) {
    return { ok: true as const }
  }

  const name = String(formData.get("name") || "").trim()
  const email = String(formData.get("email") || "").trim().toLowerCase()
  const phone = String(formData.get("phone") || "").trim() || null
  const topic = String(formData.get("topic") || "").trim()
  const orderNumber = String(formData.get("orderNumber") || "").trim() || null
  const message = String(formData.get("message") || "").trim()
  const pageUrl = String(formData.get("pageUrl") || "").trim() || null

  if (!name || name.length < 2) return { ok: false as const, error: "Indiquez votre nom." }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false as const, error: "Indiquez un e-mail valide." }
  }
  if (!ISSUE_TOPICS.has(topic)) return { ok: false as const, error: "Choisissez le type de problème." }
  if (message.length < 12) return { ok: false as const, error: "Décrivez le problème en quelques phrases." }
  if (message.length > 4000) return { ok: false as const, error: "Le message est trop long." }

  const recent = await prisma.tritonisShopIssue.findFirst({
    where: { email, createdAt: { gte: new Date(Date.now() - 2 * 60 * 1000) } },
    select: { id: true },
  })
  if (recent) {
    return { ok: false as const, error: "Un signalement vient d’être envoyé. Patientez un instant." }
  }

  const session = await getCustomerSession()
  await prisma.tritonisShopIssue.create({
    data: {
      topic,
      name,
      email,
      phone,
      orderNumber,
      message,
      pageUrl,
      customerId: session?.id || null,
    },
  })
  revalidatePath("/admin/tritonis-shop")
  revalidatePath("/admin/tritonis-shop/signalements")
  return { ok: true as const }
}
