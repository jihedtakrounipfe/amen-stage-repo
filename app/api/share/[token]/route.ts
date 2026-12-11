import { NextRequest, NextResponse } from "next/server"
import {
  getDocumentShareByToken,
  shareUnlockBinding,
  validateShareAccess,
  verifyShareUnlockCookie,
} from "@/app/actions/document-share"
import {
  passwordFromJsonBody,
  safeShareFailure,
  SHARE_UNLOCK_MAX_AGE_SECONDS,
  shareUnlockCookieName,
  shareUnlockToken,
} from "@/lib/share-access"
import { checkRateLimit } from "@/lib/rate-limit"
import { clientIp } from "@/lib/login-throttle"
import { logShareTokenFailure } from "@/lib/share-failure"
import { logSecurityEvent, requestIp } from "@/lib/security-events"

const SHARE_UNLOCK_ATTEMPTS = 10
const SHARE_UNLOCK_WINDOW_MS = 15 * 60_000

function shareSecret() {
  return process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? ""
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params
    const attempts = checkRateLimit({
      userId: `${clientIp(request) || "inconnu"}|${token.slice(0, 64)}`,
      operation: "share-unlock",
      maxRequests: SHARE_UNLOCK_ATTEMPTS,
      windowMs: SHARE_UNLOCK_WINDOW_MS,
    })
    if (!attempts.allowed) {
      return NextResponse.json({ error: safeShareFailure() }, { status: 429 })
    }
    const body = await request.json().catch(() => ({}))
    const password = passwordFromJsonBody(body)
    const validation = await validateShareAccess(token, password)

    if (!validation.valid || !validation.share) {
      logShareTokenFailure({
        reason: validation.error?.toLowerCase().includes("expir")
          ? "expired"
          : validation.error?.toLowerCase().includes("mot de passe")
            ? "bad_password"
            : "not_found",
        token,
        request,
      })
      return NextResponse.json(
        { error: validation.error || safeShareFailure() },
        { status: 403 }
      )
    }

    const share = validation.share
    const response = NextResponse.json({ success: true })

    const binding = await shareUnlockBinding(token)
    if (binding) {
      const unlock = await shareUnlockToken(token, shareSecret(), { binding })
      if (!unlock) {
        return NextResponse.json({ error: "Configuration indisponible" }, { status: 503 })
      }
      response.cookies.set(shareUnlockCookieName(token), unlock, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: SHARE_UNLOCK_MAX_AGE_SECONDS,
      })
    }

    logSecurityEvent({
      event: "share.access_granted",
      outcome: "success",
      route: request.nextUrl.pathname,
      ip: requestIp(request),
      resource: token,
      method: request.method,
      status: 200,
    })
    return response
  } catch {
    console.error("share unlock failed")
    return NextResponse.json({ error: safeShareFailure() }, { status: 500 })
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params
    const result = await getDocumentShareByToken(token)
    if (result.error || !result.share) {
      return NextResponse.json({ error: result.error || safeShareFailure() }, { status: 404 })
    }

    const share = result.share
    let unlockVerified = !share.password
    if (share.password) {
      const cookie = request.cookies.get(shareUnlockCookieName(token))?.value
      unlockVerified = await verifyShareUnlockCookie(token, cookie)
      if (!unlockVerified) {
        logShareTokenFailure({ reason: "password_required", token, request })
        return NextResponse.json({ error: "Mot de passe requis" }, { status: 403 })
      }
    }

    const validation = await validateShareAccess(token, undefined, {
      unlockVerified,
    })
    if (!validation.valid || !validation.share) {
      logShareTokenFailure({
        reason: validation.error?.toLowerCase().includes("expir") ? "expired" : "not_found",
        token,
        request,
      })
      return NextResponse.json({ error: validation.error || safeShareFailure() }, { status: 403 })
    }

    const visible = validation.share
    return NextResponse.json({
      share: {
        id: visible.id,
        document: {
          id: visible.document.id,
          name: visible.document.name,
          type: visible.document.type,
          mimeType: visible.document.mimeType,
        },
        expiresAt: visible.expiresAt,
        downloadLimit: visible.downloadLimit,
        downloadCount: visible.downloadCount,
      },
    })
  } catch {
    console.error("share read failed")
    return NextResponse.json({ error: safeShareFailure() }, { status: 500 })
  }
}
