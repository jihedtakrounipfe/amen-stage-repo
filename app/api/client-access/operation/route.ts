import { NextResponse } from "next/server"
import { getClientOperationByToken } from "@/app/actions/client-access-token"

export async function POST(request: Request) {
  try {
    const { token } = await request.json()

    if (!token || typeof token !== "string") {
      return NextResponse.json({ error: "Token requis" }, { status: 400 })
    }

    const operationData = await getClientOperationByToken(token)

    if (operationData.error) {
      return NextResponse.json({ error: operationData.error }, { status: 404 })
    }

    return NextResponse.json(operationData)
  } catch (error: any) {
    console.error("Error getting client operation:", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}
