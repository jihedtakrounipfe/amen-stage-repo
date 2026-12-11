import { NextResponse } from "next/server"
import { getOpsContext } from "@/lib/ops/context"
import { prisma } from "@/lib/prisma"
import { storedFileHeaders } from "@/lib/document-download-access"
import { fetchStoredBlob } from "@/lib/private-blob"

/**
 * Affiche la facture fournisseur jointe à un achat, sans donner son adresse de stockage.
 * Proxy applicatif uniquement : un attachment encore public au CDN reste lisible hors app.
 */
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
  const stored = await fetchStoredBlob(purchase.attachmentUrl)
  if (!stored) return NextResponse.json({ error: "Fichier indisponible" }, { status: 502 })
  return new Response(stored.body, {
    headers: {
      ...storedFileHeaders({
        mimeType: purchase.attachmentType || stored.contentType,
        filename: "facture-fournisseur",
        mode: "inline",
      }),
      "cache-control": "private, max-age=300",
    },
  })
}
