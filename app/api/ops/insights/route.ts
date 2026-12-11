import { NextResponse } from "next/server"
import { bearerAuthorization } from "@/lib/bearer-secret"
import { auth } from "@/lib/auth"
import { getOpsContext } from "@/lib/ops/context"
import { loadInsights } from "@/lib/ops/insights"

export async function GET(request: Request) {
  const period = new URL(request.url).searchParams.get("period") || "month"
  const header = request.headers.get("authorization")
  const verdict = bearerAuthorization(header, process.env.OPS_INSIGHTS_TOKEN)
  if (verdict === "rejected") {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 })
  }
  if (verdict === "accepted") {
    const data = await loadInsights(period)
    return NextResponse.json(data)
  }
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: "Non authentifié" }, { status: 401 })
  const ctx = await getOpsContext()
  // Les analyses contiennent les marges : il faut aussi le droit « Prix d'achat & marges ».
  if ((!ctx.canInsights || !ctx.canSeeMargins) && ctx.role !== "ADMIN") {
    return NextResponse.json({ error: "Droit insuffisant" }, { status: 403 })
  }
  const data = await loadInsights(period, ctx)
  return NextResponse.json(data)
}
