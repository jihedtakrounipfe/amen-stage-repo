import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { validateClientAccessToken } from "@/app/actions/client-access-token"
import { isClientAccessTokenShape } from "@/lib/api-authz-input"

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    const token = body && typeof body === "object" ? (body as { token?: unknown }).token : undefined

    if (!token || typeof token !== "string") {
      return NextResponse.json({ error: "Token requis" }, { status: 400 })
    }
    if (!isClientAccessTokenShape(token)) {
      return NextResponse.json({ error: "Token invalide" }, { status: 401 })
    }

    // Valider le token
    const validation = await validateClientAccessToken(token)

    if (!validation.valid) {
      return NextResponse.json({ error: validation.error === "Token expiré" ? "Token expiré" : "Token invalide" }, { status: 401 })
    }

    // Stocker le token dans un cookie sécurisé
    const cookieStore = await cookies()
    cookieStore.set("client_access_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30, // 30 jours
      path: "/",
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error setting client access token:", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}
