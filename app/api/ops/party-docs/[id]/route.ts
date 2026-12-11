import { NextResponse } from "next/server"
import { getOpsContext } from "@/lib/ops/context"
import { prisma } from "@/lib/prisma"
import { storedFileHeaders } from "@/lib/document-download-access"
import { fetchStoredBlob } from "@/lib/private-blob"

/**
 * Affiche une pièce (patente, RNE, CIN…) sans jamais donner son adresse de stockage.
 * Réservé à l'administration, aux achats (fournisseurs) et à la personne qui l'a photographiée.
 *
 * Les uploads OPS restent hors périmètre d'écriture de ce module (lib/ops/*) : tant qu'ils
 * sont faits en Blob public, ce proxy n'empêche pas la lecture directe de l'URL CDN.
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

  const stored = await fetchStoredBlob(doc.url)
  if (!stored) return NextResponse.json({ error: "Fichier indisponible" }, { status: 502 })
  return new Response(stored.body, {
    headers: {
      ...storedFileHeaders({
        mimeType: doc.contentType || stored.contentType,
        filename: `piece-${doc.kind.toLowerCase()}`,
        mode: "inline",
      }),
      "cache-control": "private, max-age=300",
    },
  })
}
