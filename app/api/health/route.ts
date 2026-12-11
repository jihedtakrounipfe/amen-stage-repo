import { NextResponse } from "next/server"
import { emitMonitoringHeartbeat } from "@/lib/monitoring-heartbeat"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export function GET() {
  emitMonitoringHeartbeat(new Date(), "/api/health")
  return NextResponse.json(
    { status: "ok" },
    { headers: { "Cache-Control": "no-store" } },
  )
}
