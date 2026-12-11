import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { getOpsContext, type OpsContext } from "@/lib/ops/context"
import { isImportKind } from "@/lib/ops/import-spec"
import { canImport, readSheet, runImport, templateWorkbook } from "@/lib/ops/import-run"
import { safeErrorMessage } from "@/lib/api-authz-input"

const MAX_BYTES = 5 * 1024 * 1024

async function context() {
  try {
    return await getOpsContext()
  } catch {
    return null
  }
}

/** Modèle Excel : GET /api/ops/import?template=articles */
export async function GET(request: Request) {
  const ctx = await context()
  if (!ctx) return NextResponse.json({ ok: false, error: "Non authentifié" }, { status: 401 })
  const kind = new URL(request.url).searchParams.get("template")
  if (!isImportKind(kind)) return NextResponse.json({ ok: false, error: "Type inconnu" }, { status: 400 })
  if (!canImport(ctx, kind)) return NextResponse.json({ ok: false, error: "Droit insuffisant" }, { status: 403 })
  const buffer = await templateWorkbook(kind)
  return new NextResponse(new Uint8Array(buffer as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="modele-${kind}.xlsx"`,
      "Cache-Control": "no-store",
    },
  })
}

/** Contrôle (mode=preview) ou enregistrement (mode=commit) d'un fichier. */
export async function POST(request: Request) {
  const ctx: OpsContext | null = await context()
  if (!ctx) return NextResponse.json({ ok: false, error: "Non authentifié" }, { status: 401 })
  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ ok: false, error: "Envoi illisible" }, { status: 400 })
  }
  const kind = formData.get("kind")
  if (!isImportKind(kind)) return NextResponse.json({ ok: false, error: "Type inconnu" }, { status: 400 })
  if (!canImport(ctx, kind)) return NextResponse.json({ ok: false, error: "Droit insuffisant" }, { status: 403 })
  const file = formData.get("file")
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ ok: false, error: "Choisissez un fichier" }, { status: 400 })
  if (file.size > MAX_BYTES) return NextResponse.json({ ok: false, error: "Fichier trop lourd (5 Mo maximum)" }, { status: 400 })
  const commit = formData.get("mode") === "commit"
  try {
    const sheet = await readSheet(file)
    if (sheet.length < 2) return NextResponse.json({ ok: false, error: "Le fichier ne contient aucune ligne sous les en-têtes" }, { status: 400 })
    const report = await runImport(ctx, kind, sheet, commit)
    if (commit) {
      for (const path of ["/ops/stock", "/ops/clients", "/ops/achats", "/ops/echeances", "/ops/carte", "/ops"]) revalidatePath(path)
    }
    return NextResponse.json({ ok: true, committed: commit, report })
  } catch (error) {
    return NextResponse.json({ ok: false, error: safeErrorMessage(error, "Import refusé") }, { status: 400 })
  }
}
