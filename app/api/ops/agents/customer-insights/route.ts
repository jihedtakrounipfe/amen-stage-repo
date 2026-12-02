import { timingSafeEqual } from "node:crypto"
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { parseAiAlerts } from "@/lib/ops/customer-alerts"

/**
 * API des agents IA Amen Global (projet externe).
 * Auth : en-tête `Authorization: Bearer <OPS_AGENTS_TOKEN>`.
 *
 * GET  → données utiles au calcul (clients, dernières visites, rythme, ventes et crédits récents).
 * POST → { insights: [{ customerId, nextVisitAt?, nextVisitReason?, priority?, alerts?, summary?, source? }] }
 *        Upsert par client (500 max par appel). Voir docs/agents-ia.md.
 */

function authorized(request: Request) {
  const token = process.env.OPS_AGENTS_TOKEN
  if (!token || token.length < 24) return false
  const header = request.headers.get("authorization") || ""
  const given = header.startsWith("Bearer ") ? header.slice(7) : ""
  const a = Buffer.from(given)
  const b = Buffer.from(token)
  return a.length === b.length && timingSafeEqual(a, b)
}

const DAY = 86_400_000

export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 })
  const since = new Date(Date.now() - 90 * DAY)
  const [customers, docs, stops] = await Promise.all([
    prisma.opsCustomer.findMany({
      where: { active: true },
      select: {
        id: true,
        name: true,
        city: true,
        category: true,
        lat: true,
        lng: true,
        sellerUserId: true,
        zoneId: true,
        visitEveryDays: true,
        lastVisitAt: true,
        creditLimitMillimes: true,
        paymentDays: true,
        rating: true,
        insight: { select: { nextVisitAt: true, priority: true, computedAt: true } },
      },
    }),
    prisma.opsDocument.findMany({
      where: { createdAt: { gte: since }, status: { not: "CANCELLED" }, customerId: { not: null } },
      select: {
        customerId: true,
        kind: true,
        sourceDocumentId: true,
        createdAt: true,
        htMillimes: true,
        totalMillimes: true,
        paidMillimes: true,
        dueDate: true,
        lines: { select: { productId: true, qty: true, unitHtMillimes: true, costMillimes: true } },
      },
    }),
    prisma.opsTourStop.findMany({
      where: { visitedAt: { gte: since }, customerId: { not: null } },
      select: { customerId: true, visitedAt: true, outcome: true, saleMillimes: true },
    }),
  ])
  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    windowDays: 90,
    customers,
    documents: docs.filter((doc) => !(doc.kind === "INVOICE" && doc.sourceDocumentId)),
    visits: stops,
  })
}

type Incoming = {
  customerId?: unknown
  nextVisitAt?: unknown
  nextVisitReason?: unknown
  priority?: unknown
  alerts?: unknown
  summary?: unknown
  source?: unknown
}

export async function POST(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 })
  let body: { insights?: Incoming[] }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "JSON invalide" }, { status: 400 })
  }
  const rows = Array.isArray(body.insights) ? body.insights.slice(0, 500) : []
  if (!rows.length) return NextResponse.json({ error: "Champ « insights » vide" }, { status: 400 })

  const ids = rows.map((row) => (typeof row.customerId === "string" ? row.customerId : "")).filter(Boolean)
  const known = new Set((await prisma.opsCustomer.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((row) => row.id))

  let saved = 0
  const rejected: Array<{ customerId: unknown; error: string }> = []
  for (const row of rows) {
    const customerId = typeof row.customerId === "string" ? row.customerId : ""
    if (!known.has(customerId)) {
      rejected.push({ customerId: row.customerId, error: "Client inconnu" })
      continue
    }
    const next = typeof row.nextVisitAt === "string" ? new Date(row.nextVisitAt) : null
    if (next && Number.isNaN(next.getTime())) {
      rejected.push({ customerId, error: "nextVisitAt invalide (ISO 8601 attendu)" })
      continue
    }
    const data = {
      nextVisitAt: next,
      nextVisitReason: typeof row.nextVisitReason === "string" ? row.nextVisitReason.slice(0, 500) : null,
      priority: typeof row.priority === "number" ? Math.max(0, Math.min(100, Math.round(row.priority))) : 0,
      alerts: parseAiAlerts(row.alerts).map(({ level, code, message }) => ({ level, code, message })),
      summary: typeof row.summary === "string" ? row.summary.slice(0, 2000) : null,
      source: typeof row.source === "string" ? row.source.slice(0, 80) : null,
      computedAt: new Date(),
    }
    await prisma.opsCustomerInsight.upsert({ where: { customerId }, update: data, create: { customerId, ...data } })
    saved += 1
  }
  return NextResponse.json({ saved, rejected })
}
