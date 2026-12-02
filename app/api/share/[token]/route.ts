import { NextRequest, NextResponse } from "next/server"
import { validateShareAccess, incrementShareDownloadCount, getDocumentShareByToken } from "@/app/actions/document-share"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params
    const body = await request.json().catch(() => ({}))
    const password = body.password || ""

    // Valider l'accès
    const validation = await validateShareAccess(token, password)

    if (!validation.valid || !validation.share) {
      return NextResponse.json(
        { error: validation.error || "Accès refusé" },
        { status: 403 }
      )
    }

    const share = validation.share

    // Incrémenter le compteur
    await incrementShareDownloadCount(token)

    // Rediriger vers l'URL du document
    return NextResponse.json({
      success: true,
      url: share.document.url,
      documentName: share.document.name,
    })
  } catch (error: any) {
    console.error("Error in share download route:", error)
    return NextResponse.json(
      { error: error.message || "Erreur lors du téléchargement" },
      { status: 500 }
    )
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params
    const searchParams = request.nextUrl.searchParams
    const password = searchParams.get("password") || ""

    // Valider l'accès
    const validation = await validateShareAccess(token, password)

    if (!validation.valid || !validation.share) {
      return NextResponse.json(
        { error: validation.error || "Accès refusé" },
        { status: 403 }
      )
    }

    const share = validation.share

    // Retourner les informations du partage
    return NextResponse.json({
      share: {
        id: share.id,
        document: {
          id: share.document.id,
          name: share.document.name,
          url: share.document.url,
          type: share.document.type,
          mimeType: share.document.mimeType,
        },
        expiresAt: share.expiresAt,
        downloadLimit: share.downloadLimit,
        downloadCount: share.downloadCount,
      },
    })
  } catch (error: any) {
    console.error("Error in share GET route:", error)
    return NextResponse.json(
      { error: error.message || "Erreur lors de la récupération" },
      { status: 500 }
    )
  }
}



