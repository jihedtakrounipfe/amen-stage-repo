import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { getOpsContext } from "@/lib/ops/context"
import { loadInsights } from "@/lib/ops/insights"

export async function GET(request: Request) {
  const period = new URL(request.url).searchParams.get("period") || "month"
  const token = process.env.OPS_INSIGHTS_TOKEN
  const header = request.headers.get("authorization")
  if (token && header === `Bearer ${token}`) {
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
