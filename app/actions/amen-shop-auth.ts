"use server"

import bcrypt from "bcryptjs"
import { revalidatePath } from "next/cache"
import { headers } from "next/headers"
import { prisma } from "@/lib/prisma"
import { forwardedClientIp, guardedLogin, LOGIN_LOCKED_MESSAGE, scopedThrottleKeys } from "@/lib/appsec-login-guard"
import {
  clearAmenShopCustomerCookie,
  getAmenShopCustomerSession,
  setAmenShopCustomerCookie,
} from "@/lib/amen-shop-customer"
import { attachAmenShopRequestsByEmail } from "@/lib/amen-shop-notifications"

function revalidateAccount() {
  revalidatePath("/gros")
  revalidatePath("/gros/compte")
  revalidatePath("/gros/compte/demandes")
  revalidatePath("/gros/compte/notifications")
  revalidatePath("/gros/panier")
  revalidatePath("/gros/demande")
}

export async function registerAmenShopCustomer(formData: FormData) {
  const name = String(formData.get("name") || "").trim()
  const email = String(formData.get("email") || "").trim().toLowerCase()
  const phone = String(formData.get("phone") || "").trim() || null
  const password = String(formData.get("password") || "")
  if (!name || !email || password.length < 8) {
    return { ok: false as const, error: "Nom, e-mail et mot de passe (8 caractères min.) requis." }
  }
  const exists = await prisma.amenShopCustomer.findUnique({ where: { email } })
  if (exists) return { ok: false as const, error: "Un compte existe déjà avec cet e-mail." }

  const customer = await prisma.amenShopCustomer.create({
    data: {
      name,
      email,
      phone,
      passwordHash: await bcrypt.hash(password, 10),
    },
  })
  await setAmenShopCustomerCookie({ sub: customer.id, email: customer.email, name: customer.name })
  await attachAmenShopRequestsByEmail(customer.id, customer.email)
  revalidateAccount()
  return { ok: true as const }
}

export async function loginAmenShopCustomer(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase()
  const password = String(formData.get("password") || "")
  const requestHeaders = await headers()
  const ip = forwardedClientIp(requestHeaders.get("x-forwarded-for"), requestHeaders.get("x-real-ip"))
  const attempt = await guardedLogin(scopedThrottleKeys("gros", email, ip), async () => {
    const found = await prisma.amenShopCustomer.findUnique({ where: { email } })
    if (!found) return null
    return (await bcrypt.compare(password, found.passwordHash)) ? found : null
  })
  if (attempt.status === "locked") return { ok: false as const, error: LOGIN_LOCKED_MESSAGE }
  if (attempt.status !== "ok") return { ok: false as const, error: "E-mail ou mot de passe incorrect." }
  const customer = attempt.value
  await setAmenShopCustomerCookie({ sub: customer.id, email: customer.email, name: customer.name })
  await attachAmenShopRequestsByEmail(customer.id, customer.email)
  revalidateAccount()
  return { ok: true as const }
}

export async function logoutAmenShopCustomer() {
  await clearAmenShopCustomerCookie()
  revalidateAccount()
  return { ok: true as const }
}

export async function updateAmenShopProfile(formData: FormData) {
  const session = await getAmenShopCustomerSession()
  if (!session) return { ok: false as const, error: "Connectez-vous." }
  const name = String(formData.get("name") || "").trim()
  const phone = String(formData.get("phone") || "").trim() || null
  if (!name) return { ok: false as const, error: "Le nom est requis." }
  const customer = await prisma.amenShopCustomer.update({
    where: { id: session.id },
    data: { name, phone },
  })
  await setAmenShopCustomerCookie({ sub: customer.id, email: customer.email, name: customer.name })
  revalidateAccount()
  return { ok: true as const }
}
