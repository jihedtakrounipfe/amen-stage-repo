import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getEmailConfig, sendEmail } from "@/lib/email-service"
import { BusinessUnit } from "@prisma/client"
import { getTurnstileSecretKey, TURNSTILE_TEST_SECRET_KEY } from "@/lib/turnstile-config"
import { getAmenShopCustomerSession } from "@/lib/amen-shop-customer"
import { escapeHtml, isPlausibleEmail, turnstileSecretFor } from "@/lib/api-authz-input"
import { checkRateLimit } from "@/lib/rate-limit"
import { clientIp } from "@/lib/login-throttle"

export const runtime = "nodejs"

const OPTIONAL_TEXT_FIELDS = [
  "phone",
  "message",
  "businessUnit",
  "source",
  "company",
  "product",
  "productId",
  "quantity",
  "country",
  "category",
  "budget",
  "deadline",
  "incoterm",
  "destination",
  "orderType",
  "paymentMethod",
] as const

type ContactPayload = {
  name: string
  email: string
  phone?: string
  subject: string
  message: string
  turnstileToken: string
  businessUnit?: "AMEN" | "TRADING"
  source?: string
  company?: string
  product?: string
  productId?: string
  productIds?: string[]
  productItems?: { productId: string; quantity: number; name: string }[]
  quantity?: string
  country?: string
  category?: string
  budget?: string
  deadline?: string
  incoterm?: string
  destination?: string
  orderType?: string
  paymentMethod?: string
}

async function verifyTurnstile(params: {
  token: string
  secret: string
  remoteip?: string | null
}) {
  const body = new URLSearchParams()
  body.set("secret", params.secret)
  body.set("response", params.token)
  if (params.remoteip) body.set("remoteip", params.remoteip)

  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  })

  if (!res.ok) throw new Error(`Turnstile verification failed (${res.status})`)
  const data = (await res.json()) as { success?: boolean; ["error-codes"]?: string[] }
  return data
}

export async function POST(req: Request) {
  let payload: ContactPayload
  try {
    payload = (await req.json()) as ContactPayload
  } catch {
    return NextResponse.json({ ok: false, error: "INVALID_JSON" }, { status: 400 })
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ ok: false, error: "INVALID_JSON" }, { status: 400 })
  }

  const required = ["name", "email", "subject", "turnstileToken"] as const
  for (const key of required) {
    const v = payload[key]
    if (typeof v !== "string" || v.trim().length === 0) {
      return NextResponse.json({ ok: false, error: `MISSING_${key.toUpperCase()}` }, { status: 400 })
    }
  }
  if (!isPlausibleEmail(payload.email)) {
    return NextResponse.json({ ok: false, error: "INVALID_EMAIL" }, { status: 400 })
  }
  if (payload.name.length > 120 || payload.subject.length > 200 || (typeof payload.message === "string" && payload.message.length > 5000)) {
    return NextResponse.json({ ok: false, error: "TOO_LONG" }, { status: 400 })
  }
  for (const key of OPTIONAL_TEXT_FIELDS) {
    const value = payload[key]
    if (value !== undefined && value !== null && typeof value !== "string") {
      return NextResponse.json({ ok: false, error: "INVALID_FIELD" }, { status: 400 })
    }
  }

  const message = typeof payload.message === "string" ? payload.message.trim() : ""
  const productId = typeof payload.productId === "string" ? payload.productId.trim().slice(0, 120) : ""
  if (!message && !productId) {
    return NextResponse.json({ ok: false, error: "MISSING_MESSAGE" }, { status: 400 })
  }

  const limit = checkRateLimit({
    userId: clientIp(req) || "inconnu",
    operation: "contact",
    maxRequests: 10,
    windowMs: 10 * 60_000,
  })
  if (!limit.allowed) {
    return NextResponse.json({ ok: false, error: "RATE_LIMITED" }, { status: 429 })
  }

  // Verify captcha — do not pass remoteip (proxy/header mismatch causes false failures).
  // On localhost, use Cloudflare dummy keys (real keys try /cdn-cgi clearance over HTTPS).
  try {
    const host =
      req.headers.get("x-forwarded-host") ||
      req.headers.get("host") ||
      ""
    const secret = turnstileSecretFor({
      host,
      nodeEnv: process.env.NODE_ENV,
      configured: getTurnstileSecretKey(null),
      localTestSecret: TURNSTILE_TEST_SECRET_KEY,
    })
    if (!secret) throw new Error("TURNSTILE_SECRET_KEY is not configured")

    const result = await verifyTurnstile({ token: payload.turnstileToken, secret })
    if (!result.success) {
      return NextResponse.json({ ok: false, error: "CAPTCHA_FAILED", details: result["error-codes"] || [] }, { status: 400 })
    }
  } catch {
    // Do not leak internal details; display-only.
    return NextResponse.json({ ok: false, error: "CAPTCHA_UNAVAILABLE" }, { status: 503 })
  }

  // Envoyer email de notification
  let emailSent = false
  try {
    const host =
      req.headers.get("x-forwarded-host") ||
      req.headers.get("host") ||
      ""
    const isShop = payload.source === "amen_shop"
    const isAmen =
      payload.businessUnit === "AMEN" || host.includes("amenglobal.tn") || isShop
    const businessUnit = isAmen ? BusinessUnit.AMEN : BusinessUnit.TRADING
    const config = await getEmailConfig(businessUnit)

    console.log("📧 Contact form email config:", {
      businessUnit,
      provider: config.provider,
      host: config.smtp?.host,
      port: config.smtp?.port,
      from: config.from.email,
      source: payload.source || "contact",
    })

    if (config.provider === "console") {
      throw new Error("SMTP Amen non configuré — redémarrez le serveur après .env.local")
    }

    const subject = (isShop
      ? payload.orderType === "retail"
        ? `Amen Shop — commande détail : ${payload.product || payload.subject}`
        : `Amen Shop — demande spécifique : ${payload.product || payload.subject}`
      : `Nouveau message de contact - ${payload.subject}`
    ).replace(/[\r\n]+/g, " ").slice(0, 250)
    const e = escapeHtml
    const html = isShop
      ? `
      <h2>${payload.orderType === "retail" ? "Amen Shop — commande détail" : "Amen Shop — demande spécifique"}</h2>
      <p><strong>Nom:</strong> ${e(payload.name)}</p>
      ${payload.company ? `<p><strong>Société:</strong> ${e(payload.company)}</p>` : ""}
      <p><strong>Email:</strong> ${e(payload.email)}</p>
      ${payload.phone ? `<p><strong>Téléphone:</strong> ${e(payload.phone)}</p>` : ""}
      ${payload.category ? `<p><strong>Famille:</strong> ${e(payload.category)}</p>` : ""}
      ${payload.productId ? `<p><strong>Réf. produit:</strong> ${e(payload.productId)}</p>` : ""}
      ${payload.product ? `<p><strong>Produit / besoin:</strong> ${e(payload.product)}</p>` : ""}
      ${payload.quantity ? `<p><strong>Quantité / volume:</strong> ${e(payload.quantity)}</p>` : ""}
      ${payload.paymentMethod ? `<p><strong>Mode de paiement:</strong> ${e(payload.paymentMethod)}</p>` : ""}
      ${payload.budget ? `<p><strong>Budget indicatif:</strong> ${e(payload.budget)}</p>` : ""}
      ${payload.country ? `<p><strong>Destination:</strong> ${e(payload.country)}</p>` : ""}
      ${payload.incoterm ? `<p><strong>Incoterm:</strong> ${e(payload.incoterm)}</p>` : ""}
      ${payload.deadline ? `<p><strong>Échéance souhaitée:</strong> ${e(payload.deadline)}</p>` : ""}
      <p><strong>Précisions:</strong><br>${e(message || "—").replace(/\n/g, "<br>")}</p>
    `
      : `
      <h2>Nouveau message de contact</h2>
      <p><strong>Nom:</strong> ${e(payload.name)}</p>
      <p><strong>Email:</strong> ${e(payload.email)}</p>
      ${payload.phone ? `<p><strong>Téléphone:</strong> ${e(payload.phone)}</p>` : ''}
      <p><strong>Sujet:</strong> ${e(payload.subject)}</p>
      <p><strong>Message:</strong><br>${e(message || "—").replace(/\n/g, '<br>')}</p>
    `

    await sendEmail(
      config,
      config.from.email,
      subject,
      html,
      isShop ? "Amen Shop" : "Amen Global Assistance",
      payload.email,
    )
    emailSent = true
  } catch (error: any) {
    console.error("Error sending contact email:", error)
  }

  if (payload.source === "amen_shop") {
    try {
      const session = await getAmenShopCustomerSession()
      let amenShopCustomerId = session?.id ?? null
      if (!amenShopCustomerId) {
        const byEmail = await prisma.amenShopCustomer.findUnique({
          where: { email: payload.email.trim().toLowerCase() },
          select: { id: true },
        })
        amenShopCustomerId = byEmail?.id ?? null
      }

      await prisma.quoteRequest.create({
        data: {
          businessUnit: BusinessUnit.AMEN,
          name: payload.name.trim(),
          email: payload.email.trim().toLowerCase(),
          phone: payload.phone?.trim() || null,
          country: payload.country?.trim() || null,
          message: message || `Devis gros — produit ${productId}`,
          source: "amen_shop",
          amenShopCustomerId,
          metadata: {
            company: payload.company?.trim() || null,
            category: payload.category?.trim() || null,
            product: payload.product?.trim() || null,
            productId: productId || null,
            productIds: Array.isArray(payload.productIds)
              ? payload.productIds.filter((value) => typeof value === "string" && value.trim())
              : null,
            productItems: Array.isArray(payload.productItems) ? payload.productItems.slice(0, 50) : null,
            quantity: payload.quantity?.trim() || null,
            budget: payload.budget?.trim() || null,
            incoterm: payload.incoterm?.trim() || null,
            deadline: payload.deadline?.trim() || null,
            orderType: payload.orderType?.trim() || null,
            paymentMethod: payload.paymentMethod?.trim() || null,
            subject: payload.subject,
          },
        },
      }).then(async (created) => {
        if (payload.orderType === "retail") {
          const { cartItemsFromMetadata, reserveShopCart } = await import("@/lib/ops/shop-stock")
          const items = cartItemsFromMetadata({
            productItems: payload.productItems,
            productId: productId || null,
            quantity: payload.quantity,
            product: payload.product,
          })
          if (items.length) {
            try {
              await reserveShopCart(items, `shop:${created.id}`)
            } catch (stockError) {
              console.error("Réserve stock shop échouée:", stockError)
              await prisma.quoteRequest.update({
                where: { id: created.id },
                data: {
                  adminReply: `Attention stock: ${stockError instanceof Error ? stockError.message : "réserve impossible"}`,
                },
              })
            }
          }
        }
      })
    } catch (error) {
      console.error("Error saving Amen Shop request:", error)
    }
  }

  // Optionnel : créer un client prospect (sans mot de passe) pour faciliter la création de devis
  try {
    let client = await prisma.user.findUnique({
      where: { email: payload.email }
    })

    if (!client) {
      client = await prisma.user.create({
        data: {
          email: payload.email,
          name: payload.name,
          role: "CLIENT",
          clientData: {
            phone: payload.phone || undefined
          }
        }
      })
    }
  } catch (error) {
    console.error("Error creating prospect client:", error)
    // Ne pas bloquer la réponse si la création du client échoue
  }

  return NextResponse.json({ ok: true, emailSent })
}





