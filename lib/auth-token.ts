import type { NextRequest } from "next/server"
import { getToken } from "next-auth/jwt"
import { logSecurityEvent, requestIp } from "./security-events"

/**
 * Lit le JWT Auth.js v5 côté middleware.
 * En HTTPS le cookie s'appelle `__Secure-authjs.session-token` ;
 * sans `secureCookie: true`, getToken cherche le mauvais nom → session « perdue »
 * (login OK, mais /admin renvoie au login sans message d'erreur).
 */
export async function getAuthJwt(request: NextRequest) {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
  if (!secret) return null

  const forwardedProto = request.headers.get("x-forwarded-proto")
  const isHttps =
    request.nextUrl.protocol === "https:" ||
    forwardedProto === "https" ||
    process.env.NODE_ENV === "production"

  // Prefer the cookie style that matches the current request, then fall back.
  const candidates = isHttps ? [true, false] : [false, true]
  let threw = 0

  for (const secureCookie of candidates) {
    try {
      const token = await getToken({
        req: request,
        secret,
        secureCookie,
      })
      if (token) return token
    } catch {
      threw += 1
    }
  }

  if (threw === candidates.length) {
    logSecurityEvent({
      event: "auth.session_invalid",
      outcome: "denied",
      reason: "jwt_unreadable",
      route: request.nextUrl?.pathname,
      ip: requestIp(request),
      method: request.method,
    })
    throw new Error("auth-jwt-unreadable")
  }

  return null
}
