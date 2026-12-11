import { NextRequest, NextResponse } from "next/server"
import { claimShareDownload, getDocumentShareByToken, verifyShareUnlockCookie } from "@/app/actions/document-share"
import { decideShareDownload, shareDisplayMode, shareDownloadConsumesQuota } from "@/lib/share-download"
import { storedFileHeaders } from "@/lib/document-download-access"
import { fetchStoredBlob } from "@/lib/private-blob"
import { safeShareFailure, shareUnlockCookieName } from "@/lib/share-access"
import { logShareTokenFailure } from "@/lib/share-failure"
import { logSecurityEvent, requestIp } from "@/lib/security-events"

function denialReason(decision: string): "not_found" | "expired" | "inactive" | "limit_reached" | "password_required" | "bad_password" | "locked" {
  if (decision === "expired") return "expired"
  if (decision === "limit_reached") return "limit_reached"
  if (decision === "password_required") return "password_required"
  return "not_found"
}

async function serveShare(request: NextRequest, token: string) {
  const result = await getDocumentShareByToken(token)
  if (result.error || !result.share) {
    logShareTokenFailure({ reason: "not_found", token, request })
    return NextResponse.json({ error: safeShareFailure() }, { status: 404 })
  }

  const share = result.share
  const unlocked = share.password
    ? await verifyShareUnlockCookie(token, request.cookies.get(shareUnlockCookieName(token))?.value)
    : true
  const decision = decideShareDownload({
    found: true,
    isPublic: Boolean(share.isPublic),
    hasPassword: Boolean(share.password),
    unlocked,
    expiresAt: share.expiresAt ? new Date(share.expiresAt) : null,
    downloadLimit: share.downloadLimit ?? null,
    downloadCount: share.downloadCount ?? 0,
    hasFile: typeof share.document?.url === "string" && share.document.url.length > 0,
  })
  if (decision !== "allow") {
    logShareTokenFailure({ reason: denialReason(decision), token, request })
    return NextResponse.json({ error: safeShareFailure() }, { status: 403 })
  }

  if (shareDownloadConsumesQuota(request.method)) {
    const claim = await claimShareDownload(token)
    if (claim.unavailable) return NextResponse.json({ error: safeShareFailure() }, { status: 500 })
    if (!claim.claimed) {
      logShareTokenFailure({ reason: "limit_reached", token, request })
      return NextResponse.json({ error: safeShareFailure() }, { status: 403 })
    }
  }

  logSecurityEvent({
    event: "document.download",
    outcome: "success",
    route: request.nextUrl.pathname,
    ip: requestIp(request),
    resource: token,
    method: request.method,
    status: 200,
    scope: "share",
  })
  return proxyStoredFile(share.document.url, share.document.name, share.document.mimeType, request.method)
}

async function proxyStoredFile(url: string, name: string, mimeType: string | null, method: string) {
  // Proxy applicatif après decideShareDownload. N'équivaut pas à un Blob privé au repos.
  const stored = await fetchStoredBlob(url)
  if (!stored) {
    return NextResponse.json({ error: safeShareFailure() }, { status: 404 })
  }
  return new NextResponse(stored.body, {
    status: 200,
    headers: {
      ...storedFileHeaders({
        mimeType: mimeType || stored.contentType,
        filename: name || "document",
        mode: shareDisplayMode(method),
      }),
      "Cache-Control": "private, no-store",
    },
  })
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params
    return await serveShare(request, token)
  } catch {
    console.error("share download failed")
    return NextResponse.json({ error: safeShareFailure() }, { status: 500 })
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params
    return await serveShare(request, token)
  } catch {
    console.error("share download failed")
    return NextResponse.json({ error: safeShareFailure() }, { status: 500 })
  }
}
