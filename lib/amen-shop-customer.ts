import { createHmac, timingSafeEqual } from "crypto"
import { cookies } from "next/headers"
import { prisma } from "@/lib/prisma"

export const AMEN_SHOP_CUSTOMER_COOKIE = "as_customer"

type CustomerJwt = {
  sub: string
  email: string
  name: string
}

function secretKey() {
  return process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET || "amen-shop-dev-secret"
}

function signPayload(payload: CustomerJwt & { exp: number }) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url")
  const sig = createHmac("sha256", secretKey()).update(body).digest("base64url")
  return `${body}.${sig}`
}

function verifyPayload(token: string): CustomerJwt | null {
  const [body, sig] = token.split(".")
  if (!body || !sig) return null
  const expected = createHmac("sha256", secretKey()).update(body).digest("base64url")
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as CustomerJwt & {
      exp?: number
    }
    if (!payload.exp || payload.exp < Date.now()) return null
    if (!payload.sub || !payload.email) return null
    return { sub: payload.sub, email: payload.email, name: payload.name }
  } catch {
    return null
  }
}

export async function setAmenShopCustomerCookie(payload: CustomerJwt) {
  const token = signPayload({ ...payload, exp: Date.now() + 1000 * 60 * 60 * 24 * 30 })
  ;(await cookies()).set(AMEN_SHOP_CUSTOMER_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
    secure: process.env.NODE_ENV === "production",
  })
}

export async function clearAmenShopCustomerCookie() {
  ;(await cookies()).delete(AMEN_SHOP_CUSTOMER_COOKIE)
}

export async function getAmenShopCustomerSession() {
  const token = (await cookies()).get(AMEN_SHOP_CUSTOMER_COOKIE)?.value
  if (!token) return null
  const payload = verifyPayload(token)
  if (!payload) return null
  return { id: payload.sub, email: payload.email, name: payload.name }
}

export async function getAmenShopCustomer() {
  const session = await getAmenShopCustomerSession()
  if (!session) return null
  return prisma.amenShopCustomer.findUnique({
    where: { id: session.id },
    select: { id: true, email: true, name: true, phone: true, createdAt: true },
  })
}
