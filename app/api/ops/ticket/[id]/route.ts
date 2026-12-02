import { NextResponse } from "next/server"
import { getOpsContext } from "@/lib/ops/context"
import { ticketForDocument } from "@/lib/ops/ticket-data"

/** Contenu d'une facture, d'un BL ou d'un ticket pour l'imprimante ticket du vendeur. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  let ctx
  try {
    ctx = await getOpsContext()
  } catch {
    return NextResponse.json({ ok: false, error: "Non authentifié" }, { status: 401 })
  }
  const { id } = await params
  const ticket = await ticketForDocument(id, ctx)
  if (!ticket) return NextResponse.json({ ok: false, error: "Pièce introuvable" }, { status: 404 })
  return NextResponse.json({ ok: true, ticket }, { headers: { "cache-control": "no-store" } })
}
