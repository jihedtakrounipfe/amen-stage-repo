import { NextRequest, NextResponse } from "next/server"
import {
  DEV_GATE_COOKIE,
  devGateCookieOptions,
  devGateCookieValue,
  devGatePasswordMatches,
  readDevGatePassword,
} from "@/lib/dev-gate"
import { checkRateLimit } from "@/lib/rate-limit"
import { clientIp } from "@/lib/login-throttle"

export async function POST(request: NextRequest) {
  try {
    const configured = readDevGatePassword(process.env.DEV_GATE_PASSWORD)
    if (!configured.ok) {
      return NextResponse.json(
        { success: false, error: "Configuration indisponible" },
        { status: 503 },
      )
    }

    const attempts = checkRateLimit({
      userId: clientIp(request) || "inconnu",
      operation: "dev-gate",
      maxRequests: 10,
      windowMs: 15 * 60_000,
    })
    if (!attempts.allowed) {
      return NextResponse.json(
        { success: false, error: "Trop de tentatives" },
        { status: 429 },
      )
    }

    const body = await request.json().catch(() => null)
    const password = body && typeof body.password === "string" ? body.password : ""
    if (!(await devGatePasswordMatches(password, configured.password))) {
      return NextResponse.json(
        { success: false, error: "Mot de passe incorrect" },
        { status: 401 },
      )
    }

    const response = NextResponse.json({ success: true })
    response.cookies.set(DEV_GATE_COOKIE, await devGateCookieValue(configured.password), {
      ...devGateCookieOptions(process.env.NODE_ENV === "production"),
    })
    return response
  } catch {
    return NextResponse.json(
      { success: false, error: "Erreur serveur" },
      { status: 500 },
    )
  }
}

export async function GET() {
  return NextResponse.json({ message: "Dev auth endpoint" })
}







