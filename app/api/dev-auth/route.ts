import { NextRequest, NextResponse } from "next/server"
import { cookies } from "next/headers"

const DEV_PASSWORD = "fcr"
const COOKIE_NAME = "dev-auth"
const COOKIE_VALUE = "authenticated"
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7 // 7 jours

export async function POST(request: NextRequest) {
  try {
    const { password } = await request.json()

    if (password === DEV_PASSWORD) {
      const response = NextResponse.json({ success: true })
      
      // Définir le cookie d'authentification
      response.cookies.set(COOKIE_NAME, COOKIE_VALUE, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: COOKIE_MAX_AGE,
        path: "/",
      })

      return response
    }

    return NextResponse.json(
      { success: false, error: "Mot de passe incorrect" },
      { status: 401 }
    )
  } catch (error) {
    return NextResponse.json(
      { success: false, error: "Erreur serveur" },
      { status: 500 }
    )
  }
}

export async function GET() {
  return NextResponse.json({ message: "Dev auth endpoint" })
}







