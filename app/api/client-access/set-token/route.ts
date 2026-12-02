import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { validateClientAccessToken } from "@/app/actions/client-access-token"

export async function POST(request: Request) {
  try {
    const { token } = await request.json()

    if (!token || typeof token !== "string") {
      return NextResponse.json({ error: "Token requis" }, { status: 400 })
    }

    // Valider le token
    const validation = await validateClientAccessToken(token)

    if (!validation.valid) {
      return NextResponse.json({ error: validation.error || "Token invalide" }, { status: 401 })
    }

    // Stocker le token dans un cookie sécurisé
    const cookieStore = await cookies()
    cookieStore.set("client_access_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 90, // 90 jours
      path: "/",
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error setting client access token:", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}
