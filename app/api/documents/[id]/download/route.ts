import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getSessionUser } from "@/lib/rbac"
import { DocumentVisibility } from "@prisma/client"
import { checkFolderAccess } from "@/app/actions/folder-permissions"

/**
 * Endpoint pour télécharger un document avec vérification des permissions
 * Génère une URL signée temporaire ou redirige vers le fichier Blob
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getSessionUser()

    // Récupérer le document
    const document = await prisma.document.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
        folder: {
          select: {
            id: true,
            visibility: true,
            userId: true,
          },
        },
      },
    })

    if (!document) {
      return NextResponse.json({ error: "Document introuvable" }, { status: 404 })
    }

    // Vérifier les permissions
    if (document.visibility === DocumentVisibility.PRIVATE) {
      // Seul le propriétaire peut accéder aux documents privés
      if (document.userId !== user.id) {
        return NextResponse.json({ error: "Accès refusé" }, { status: 403 })
      }
    }

    // Pour les documents d'entreprise, vérifier les permissions du dossier si applicable
    if (document.folderId && document.folder) {
      const hasAccess = await checkFolderAccess(document.folderId, user.id, "read")
      if (!hasAccess) {
        return NextResponse.json({ error: "Accès refusé" }, { status: 403 })
      }
    }

    // Rediriger vers l'URL Blob avec headers de sécurité
    // Note: Vercel Blob ne supporte pas vraiment les URLs signées,
    // mais on peut ajouter des headers de sécurité et un token temporaire
    const response = NextResponse.redirect(document.url)
    
    // Ajouter des headers de sécurité
    response.headers.set("X-Content-Type-Options", "nosniff")
    response.headers.set("X-Frame-Options", "DENY")
    response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin")
    
    // Pour les téléchargements, forcer le download
    const download = request.nextUrl.searchParams.get("download")
    if (download === "true") {
      response.headers.set("Content-Disposition", `attachment; filename="${document.name}"`)
    }

    return response
  } catch (error: any) {
    console.error("Error in document download endpoint:", error)
    return NextResponse.json(
      { error: "Erreur lors du téléchargement du document" },
      { status: 500 }
    )
  }
}

