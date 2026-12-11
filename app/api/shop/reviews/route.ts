import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { getShopCatalog } from "@/lib/shop-catalog-server"
import { getTurnstileSecretKey, TURNSTILE_TEST_SECRET_KEY } from "@/lib/turnstile-config"
import { turnstileSecretFor } from "@/lib/api-authz-input"
import { checkRateLimit } from "@/lib/rate-limit"
import { clientIp } from "@/lib/login-throttle"

export const runtime = "nodejs"

type ReviewPayload = {
  productId: string
  author: string
  text: string
  rating?: number
  turnstileToken: string
}

async function verifyTurnstile(token: string, secret: string, remoteip?: string | null) {
  const body = new URLSearchParams()
  body.set("secret", secret)
  body.set("response", token)
  if (remoteip) body.set("remoteip", remoteip)

  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  })
  if (!res.ok) throw new Error(`Turnstile verification failed (${res.status})`)
  return (await res.json()) as { success?: boolean }
}

export async function POST(req: Request) {
  let payload: ReviewPayload
  try {
    payload = (await req.json()) as ReviewPayload
  } catch {
    return NextResponse.json({ ok: false, error: "INVALID_JSON" }, { status: 400 })
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ ok: false, error: "INVALID_JSON" }, { status: 400 })
  }

  const productId = String(payload.productId || "").trim()
  const author = String(payload.author || "").trim()
  const text = String(payload.text || "").trim()
  const rating = Math.min(5, Math.max(1, Number(payload.rating) || 5))
  const turnstileToken = String(payload.turnstileToken || "").trim()

  const catalog = await getShopCatalog()
  if (!productId || !catalog.products.some((item) => item.id === productId)) {
    return NextResponse.json({ ok: false, error: "PRODUCT_NOT_FOUND" }, { status: 404 })
  }
  if (author.length < 2) {
    return NextResponse.json({ ok: false, error: "NAME_REQUIRED" }, { status: 400 })
  }
  if (text.length < 8) {
    return NextResponse.json({ ok: false, error: "TEXT_REQUIRED" }, { status: 400 })
  }
  if (author.length > 80 || text.length > 1200) {
    return NextResponse.json({ ok: false, error: "TOO_LONG" }, { status: 400 })
  }

  const limit = checkRateLimit({
    userId: clientIp(req) || "inconnu",
    operation: "shop-review",
    maxRequests: 5,
    windowMs: 10 * 60_000,
  })
  if (!limit.allowed) {
    return NextResponse.json({ ok: false, error: "RATE_LIMITED" }, { status: 429 })
  }

  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || ""
  const secret = turnstileSecretFor({
    host,
    nodeEnv: process.env.NODE_ENV,
    configured: getTurnstileSecretKey(null),
    localTestSecret: TURNSTILE_TEST_SECRET_KEY,
  })
  if (secret) {
    if (!turnstileToken) {
      return NextResponse.json({ ok: false, error: "CAPTCHA_REQUIRED" }, { status: 400 })
    }
    const captcha = await verifyTurnstile(turnstileToken, secret)
    if (!captcha.success) {
      return NextResponse.json({ ok: false, error: "CAPTCHA_FAILED" }, { status: 400 })
    }
  }

  await prisma.shopProductReview.create({
    data: {
      productId,
      author,
      text,
      rating,
      isActive: true,
    },
  })

  revalidatePath(`/gros/produits/${productId}`)
  revalidatePath(`/shop/produits/${productId}`)

  return NextResponse.json({ ok: true })
}
