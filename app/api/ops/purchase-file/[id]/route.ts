import { NextResponse } from "next/server"
import { getOpsContext } from "@/lib/ops/context"
import { prisma } from "@/lib/prisma"

/** Affiche la facture fournisseur jointe à un achat, sans donner son adresse de stockage. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  let ctx
  try {
    ctx = await getOpsContext()
  } catch {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 })
  }
  if (ctx.role !== "ADMIN" && !ctx.canPurchases && !ctx.canFinance && !ctx.canStock) return NextResponse.json({ error: "Accès refusé" }, { status: 403 })
  const { id } = await params
  const purchase = await prisma.opsPurchase.findUnique({ where: { id }, select: { attachmentUrl: true, attachmentType: true } })
  if (!purchase?.attachmentUrl) return NextResponse.json({ error: "Aucune facture jointe" }, { status: 404 })
  const upstream = await fetch(purchase.attachmentUrl, { cache: "no-store" }).catch(() => null)
  if (!upstream || !upstream.ok || !upstream.body) return NextResponse.json({ error: "Fichier indisponible" }, { status: 502 })
  return new Response(upstream.body, {
    headers: {
      "content-type": purchase.attachmentType || "application/octet-stream",
      "cache-control": "private, max-age=300",
      "content-disposition": "inline",
      "x-content-type-options": "nosniff",
    },
  })
}
