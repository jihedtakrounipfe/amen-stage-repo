import { NextResponse } from "next/server"
import { getOpsContext, type OpsContext } from "@/lib/ops/context"
import { prisma } from "@/lib/prisma"
import { MAX_PHOTO_BYTES } from "@/lib/ops/party-docs"
import { scanPartyDocument, scanToForm } from "@/lib/ops/party-scan"
import { safeErrorMessage } from "@/lib/api-authz-input"

export const maxDuration = 60

const TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"]

/**
 * Lit une patente, un extrait RNE ou une CIN et renvoie les champs à pré-remplir.
 * Rien n'est enregistré ici : la pièce est gardée quand le formulaire est envoyé.
 * `docId` relit une pièce déjà rangée dans la fiche (photo prise par un vendeur).
 */
export async function POST(request: Request) {
  let ctx: OpsContext
  try {
    ctx = await getOpsContext()
  } catch {
    return NextResponse.json({ ok: false, error: "Non authentifié" }, { status: 401 })
  }
  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ ok: false, error: "Envoi illisible" }, { status: 400 })
  }
  const target = formData.get("target") === "fournisseur" ? "fournisseur" : "client"
  const allowed =
    ctx.role === "ADMIN" ||
    (target === "client" ? ctx.canSell || ctx.seeAllClients || ctx.canSettings : ctx.canPurchases || ctx.canStock || ctx.canFinance || ctx.canSell)
  if (!allowed) return NextResponse.json({ ok: false, error: "Droit insuffisant" }, { status: 403 })

  let bytes: Buffer
  let mediaType: string
  const docId = formData.get("docId")
  if (typeof docId === "string" && docId) {
    const doc = await prisma.opsPartyDocument.findUnique({ where: { id: docId } })
    if (!doc) return NextResponse.json({ ok: false, error: "Pièce introuvable" }, { status: 404 })
    const canOpen =
      ctx.role === "ADMIN" ||
      ctx.canFinance ||
      ctx.canUsers ||
      doc.uploadedByUserId === ctx.userId ||
      (doc.customerId ? ctx.seeAllClients : false) ||
      (doc.supplierId ? ctx.canPurchases : false)
    if (!canOpen) return NextResponse.json({ ok: false, error: "Accès refusé" }, { status: 403 })
    const upstream = await fetch(doc.url, { cache: "no-store" }).catch(() => null)
    if (!upstream?.ok) return NextResponse.json({ ok: false, error: "Fichier indisponible" }, { status: 502 })
    bytes = Buffer.from(await upstream.arrayBuffer())
    mediaType = doc.contentType
  } else {
    const file = formData.get("file")
    if (!(file instanceof File) || file.size === 0) return NextResponse.json({ ok: false, error: "Choisissez une photo ou un PDF" }, { status: 400 })
    bytes = Buffer.from(await file.arrayBuffer())
    mediaType = file.type
  }
  if (!TYPES.includes(mediaType)) return NextResponse.json({ ok: false, error: "Format accepté : photo JPEG, PNG ou PDF" }, { status: 400 })
  if (bytes.length > MAX_PHOTO_BYTES) return NextResponse.json({ ok: false, error: "Fichier trop lourd (5 Mo maximum)" }, { status: 400 })

  try {
    const { scan, engine } = await scanPartyDocument(bytes, mediaType)
    return NextResponse.json({ ok: true, engine, scan, values: scanToForm(scan, target) })
  } catch (error) {
    return NextResponse.json({ ok: false, error: safeErrorMessage(error, "Lecture impossible") }, { status: 502 })
  }
}
