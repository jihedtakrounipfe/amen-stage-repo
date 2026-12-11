import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { checkFolderAccess } from "@/app/actions/folder-permissions"
import {
  contentDispositionAttachment,
  decideDocumentDownload,
  storedFileHeaders,
} from "@/lib/document-download-access"
import { isPrivateBlobUrl } from "@/lib/blob-access"
import { fetchStoredBlob } from "@/lib/private-blob"
import { logSecurityEvent, requestIp } from "@/lib/security-events"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const session = await auth()
    const user = session?.user?.id
      ? { id: session.user.id, role: String(session.user.role ?? "") }
      : null

    if (!user) {
      logSecurityEvent({
        event: "document.download_denied",
        outcome: "denied",
        reason: "unauthenticated",
        route: request.nextUrl.pathname,
        ip: requestIp(request),
        resource: id,
        method: request.method,
        status: 401,
      })
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 })
    }

    const document = await prisma.document.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        visibility: true,
        folderId: true,
        url: true,
        name: true,
        mimeType: true,
      },
    })

    const folderReadable = document?.folderId
      ? await checkFolderAccess(document.folderId, user.id, "read")
      : false

    const decision = decideDocumentDownload({
      user,
      document: document
        ? { userId: document.userId, visibility: document.visibility, folderId: document.folderId }
        : null,
      folderReadable,
    })

    if (decision === "unauthenticated") {
      logSecurityEvent({
        event: "document.download_denied",
        outcome: "denied",
        reason: "unauthenticated",
        route: request.nextUrl.pathname,
        ip: requestIp(request),
        userId: user.id,
        role: user.role,
        resource: id,
        method: request.method,
        status: 401,
      })
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 })
    }
    if (decision !== "allow" || !document) {
      logSecurityEvent({
        event: "document.download_denied",
        outcome: "denied",
        reason: decision === "allow" ? "missing" : decision,
        route: request.nextUrl.pathname,
        ip: requestIp(request),
        userId: user.id,
        role: user.role,
        resource: id,
        method: request.method,
        status: 404,
      })
      return NextResponse.json({ error: "Document introuvable" }, { status: 404 })
    }

    logSecurityEvent({
      event: "document.download",
      outcome: "success",
      route: request.nextUrl.pathname,
      ip: requestIp(request),
      userId: user.id,
      role: user.role,
      resource: document.id,
      method: request.method,
      status: 200,
    })

    // PRIVATE (y compris héritage encore public au CDN) ou Blob store privé : proxy.
    // Le proxy n'ajoute aucune confidentialité à un Blob public (lib/blob-access.ts).
    if (document.visibility === "PRIVATE" || isPrivateBlobUrl(document.url)) {
      return proxyStoredDocument(document)
    }

    // COMPANY + Blob public : redirection CDN (contenu d'entreprise au store public).
    const response = NextResponse.redirect(document.url)
    response.headers.set("X-Content-Type-Options", "nosniff")
    response.headers.set("X-Frame-Options", "DENY")
    response.headers.set("Referrer-Policy", "no-referrer")
    if (request.nextUrl.searchParams.get("download") === "true") {
      response.headers.set("Content-Disposition", contentDispositionAttachment(document.name))
    }
    return response
  } catch {
    return NextResponse.json(
      { error: "Erreur lors du téléchargement du document" },
      { status: 500 },
    )
  }
}

async function proxyStoredDocument(document: { url: string; name: string; mimeType: string | null }) {
  const stored = await fetchStoredBlob(document.url)
  if (!stored) {
    return NextResponse.json({ error: "Document introuvable" }, { status: 404 })
  }
  return new NextResponse(stored.body, {
    status: 200,
    headers: {
      ...storedFileHeaders({
        mimeType: document.mimeType || stored.contentType,
        filename: document.name,
        mode: "attachment",
      }),
      "Cache-Control": "private, no-store",
    },
  })
}
