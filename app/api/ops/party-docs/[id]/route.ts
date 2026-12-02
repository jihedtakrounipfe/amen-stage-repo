import { NextResponse } from "next/server"
import { getOpsContext } from "@/lib/ops/context"
import { prisma } from "@/lib/prisma"

/**
 * Affiche une pièce (patente, RNE, CIN…) sans jamais donner son adresse de stockage.
 * Réservé à l'administration, aux achats (fournisseurs) et à la personne qui l'a photographiée.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  let ctx
  try {
    ctx = await getOpsContext()
  } catch {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 })
  }
  const { id } = await params
  const doc = await prisma.opsPartyDocument.findUnique({ where: { id } })
  if (!doc) return NextResponse.json({ error: "Pièce introuvable" }, { status: 404 })

  const allowed =
    ctx.role === "ADMIN" ||
    ctx.canFinance ||
    ctx.canUsers ||
    doc.uploadedByUserId === ctx.userId ||
    (doc.customerId ? ctx.seeAllClients : false) ||
    (doc.supplierId ? ctx.canPurchases : false)
  if (!allowed) return NextResponse.json({ error: "Accès refusé" }, { status: 403 })

  const upstream = await fetch(doc.url, { cache: "no-store" }).catch(() => null)
  if (!upstream || !upstream.ok || !upstream.body) return NextResponse.json({ error: "Fichier indisponible" }, { status: 502 })
  return new Response(upstream.body, {
    headers: {
      "content-type": doc.contentType,
      "cache-control": "private, max-age=300",
      "content-disposition": "inline",
      "x-content-type-options": "nosniff",
    },
  })
}
