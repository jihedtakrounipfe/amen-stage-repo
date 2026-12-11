import { NextResponse } from "next/server"
import { getClientOperationByToken } from "@/app/actions/client-access-token"
import { isClientAccessTokenShape } from "@/lib/api-authz-input"

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    const token = body && typeof body === "object" ? (body as { token?: unknown }).token : undefined

    if (!token || typeof token !== "string") {
      return NextResponse.json({ error: "Token requis" }, { status: 400 })
    }
    if (!isClientAccessTokenShape(token)) {
      return NextResponse.json({ error: "Token invalide" }, { status: 404 })
    }

    const operationData = await getClientOperationByToken(token)

    if (operationData.error) {
      return NextResponse.json({ error: operationData.error === "Token expiré" ? "Token expiré" : "Token invalide" }, { status: 404 })
    }

    return NextResponse.json(operationData, { headers: { "Cache-Control": "private, no-store" } })
  } catch (error: any) {
    console.error("Error getting client operation:", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}
