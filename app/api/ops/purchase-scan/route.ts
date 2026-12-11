import { NextResponse } from "next/server"
import { getOpsContext, type OpsContext } from "@/lib/ops/context"
import { prisma } from "@/lib/prisma"
import { readDocumentJson } from "@/lib/ops/ai-read"
import { INVOICE_PROMPT, INVOICE_SCHEMA, cleanInvoice, matchSupplier, prefillLines } from "@/lib/ops/invoice-scan"
import { safeErrorMessage } from "@/lib/api-authz-input"

export const maxDuration = 60

const TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"]
const MAX_BYTES = 8 * 1024 * 1024

/**
 * Lit une facture fournisseur (photo ou PDF) et renvoie de quoi pré-remplir l'achat :
 * fournisseur reconnu, n° de facture, lignes rapprochées des articles du catalogue, totaux imprimés.
 * Rien n'est enregistré ici : la pièce est gardée avec l'achat quand on l'enregistre.
 */
export async function POST(request: Request) {
  let ctx: OpsContext
  try {
    ctx = await getOpsContext()
  } catch {
    return NextResponse.json({ ok: false, error: "Non authentifié" }, { status: 401 })
  }
  if (!ctx.canPurchases && ctx.role !== "ADMIN") return NextResponse.json({ ok: false, error: "Droit insuffisant" }, { status: 403 })
  let file: FormDataEntryValue | null
  try {
    file = (await request.formData()).get("file")
  } catch {
    return NextResponse.json({ ok: false, error: "Envoi illisible" }, { status: 400 })
  }
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ ok: false, error: "Choisissez une photo ou un PDF" }, { status: 400 })
  if (!TYPES.includes(file.type)) return NextResponse.json({ ok: false, error: "Format accepté : photo JPEG, PNG ou PDF" }, { status: 400 })
  if (file.size > MAX_BYTES) return NextResponse.json({ ok: false, error: "Fichier trop lourd (8 Mo maximum)" }, { status: 400 })

  try {
    const { data, engine } = await readDocumentJson({
      bytes: Buffer.from(await file.arrayBuffer()),
      mediaType: file.type,
      prompt: INVOICE_PROMPT,
      schema: INVOICE_SCHEMA,
    })
    const scan = cleanInvoice(data)
    const [suppliers, products] = await Promise.all([
      prisma.opsSupplier.findMany({ where: { active: true }, select: { id: true, name: true, taxId: true } }),
      prisma.opsProduct.findMany({
        where: { active: true },
        select: { id: true, name: true, sku: true, barcode: true, unitBarcode: true, unitsPerCarton: true, vatBp: true },
      }),
    ])
    const supplier = matchSupplier(scan, suppliers)
    // Correspondances apprises chez ce fournisseur (son code ou son libellé → notre article).
    const known = supplier
      ? new Map(
          (await prisma.opsSupplierProduct.findMany({ where: { supplierId: supplier.id }, select: { supplierKey: true, productId: true } }).catch(() => [] as Array<{ supplierKey: string; productId: string }>)).map((row) => [row.supplierKey, row.productId] as [string, string]),
        )
      : new Map<string, string>()
    return NextResponse.json({
      ok: true,
      engine,
      scan,
      supplierId: supplier?.id ?? null,
      lines: prefillLines(scan, products, known),
    })
  } catch (error) {
    return NextResponse.json({ ok: false, error: safeErrorMessage(error, "Lecture impossible") }, { status: 502 })
  }
}
