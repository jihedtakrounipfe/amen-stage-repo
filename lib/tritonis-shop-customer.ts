import { createHmac, timingSafeEqual } from "crypto"
import { cookies } from "next/headers"
import { prisma } from "@/lib/prisma"

export const TS_CUSTOMER_COOKIE = "ts_customer"
export const TS_CART_COOKIE = "ts_sid"

type CustomerJwt = {
  sub: string
  email: string
  name: string
}

function secretKey() {
  return process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET || "tritonis-shop-dev-secret"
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
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as CustomerJwt & { exp?: number }
    if (!payload.exp || payload.exp < Date.now()) return null
    if (!payload.sub || !payload.email) return null
    return { sub: payload.sub, email: payload.email, name: payload.name }
  } catch {
    return null
  }
}

export async function getCartSessionId(createIfMissing = false) {
  const jar = await cookies()
  const existing = jar.get(TS_CART_COOKIE)?.value
  if (existing) return existing
  if (!createIfMissing) return null
  const sid = crypto.randomUUID()
  jar.set(TS_CART_COOKIE, sid, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
    secure: process.env.NODE_ENV === "production",
  })
  return sid
}

export async function setCustomerCookie(payload: CustomerJwt) {
  const token = signPayload({ ...payload, exp: Date.now() + 1000 * 60 * 60 * 24 * 30 })
  ;(await cookies()).set(TS_CUSTOMER_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
    secure: process.env.NODE_ENV === "production",
  })
}

export async function clearCustomerCookie() {
  ;(await cookies()).delete(TS_CUSTOMER_COOKIE)
}

export async function getCustomerSession() {
  const token = (await cookies()).get(TS_CUSTOMER_COOKIE)?.value
  if (!token) return null
  const payload = verifyPayload(token)
  if (!payload) return null
  return { id: payload.sub, email: payload.email, name: payload.name }
}

export async function getShopCustomer() {
  const session = await getCustomerSession()
  if (!session) return null
  return prisma.tritonisShopCustomer.findUnique({
    where: { id: session.id },
    select: { id: true, email: true, name: true, phone: true, createdAt: true },
  })
}
