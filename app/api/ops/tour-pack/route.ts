import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { getOpsContext } from "@/lib/ops/context"
import { buildTourPack } from "@/lib/ops/tour-pack"

export async function GET() {
  const session = await auth()
  if (!session?.user || (session.user.role !== "ADMIN" && session.user.role !== "AGENT")) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 })
  }
  const ctx = await getOpsContext()
  const pack = await buildTourPack(ctx)
  return NextResponse.json(pack, { headers: { "cache-control": "no-store" } })
}
