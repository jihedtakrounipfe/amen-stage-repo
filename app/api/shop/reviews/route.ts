import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { getShopCatalog } from "@/lib/shop-catalog-server"
import { getTurnstileSecretKey } from "@/lib/turnstile-config"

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

  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || ""
  const secret = getTurnstileSecretKey(host)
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
