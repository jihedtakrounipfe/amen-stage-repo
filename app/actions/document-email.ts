"use server"

import { prisma } from "@/lib/prisma"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { sendEmailNotification } from "@/lib/email-service"
import { createDocumentShare } from "./document-share"
import { checkFolderAccess } from "./folder-permissions"
import { decideDocumentDownload } from "@/lib/document-download-access"
import { escapeHtml, escapeHtmlMultiline, headerSafe, safeHref } from "@/lib/appsec-output"

async function canReadDocument(
  user: { id: string; role?: string | null },
  document: { userId: string; visibility: "PRIVATE" | "COMPANY"; folderId: string | null }
) {
  const folderReadable = document.folderId ? await checkFolderAccess(document.folderId, user.id, "read") : false
  return (
    decideDocumentDownload({
      user: { id: user.id, role: String(user.role ?? "") },
      document,
      folderReadable,
    }) === "allow"
  )
}

/**
 * Envoie une copie d'un document par email
 */
export async function sendDocumentCopy(data: {
  documentId: string
  recipientEmail: string
  recipientName?: string
  message?: string
  createShareLink?: boolean // Créer un lien de partage temporaire
  shareExpiresInDays?: number // Expiration du lien en jours
}) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:documents:read")

    // Vérifier que le document existe
    const document = await prisma.document.findUnique({
      where: { id: data.documentId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    })

    if (!document || !(await canReadDocument(user, document))) {
      return { error: "Document introuvable" }
    }

    if (document.businessUnit !== "TRADING") {
      return { error: "Ce document n'appartient pas à Trading" }
    }

    // Créer un lien de partage temporaire si demandé
    let shareUrl: string | null = null
    if (data.createShareLink) {
      const expiresAt = data.shareExpiresInDays
        ? new Date(Date.now() + data.shareExpiresInDays * 24 * 60 * 60 * 1000)
        : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 jours par défaut

      const shareResult = await createDocumentShare({
        documentId: data.documentId,
        isPublic: true,
        expiresAt,
        downloadLimit: 1, // Limite à 1 téléchargement pour l'email
      })

      if (shareResult.error) {
        return { error: shareResult.error }
      }

      shareUrl = shareResult.publicUrl || null
    } else {
      // Utiliser l'URL directe du document
      shareUrl = document.url
    }

    // Construire l'URL complète
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.VERCEL_URL || "http://localhost:3000"
    const fullShareUrl = shareUrl?.startsWith("http") ? shareUrl : `${baseUrl}${shareUrl}`

    // Préparer le template d'email
    const emailTemplate = {
      subject: headerSafe(`Document partagé : ${document.name}`),
      body: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #3E4E6F;">Document partagé</h2>
          <p>Bonjour ${escapeHtml(data.recipientName || data.recipientEmail)},</p>
          <p>${escapeHtml(user.name || user.email)} vous a partagé un document :</p>
          <div style="background: #f5f5f5; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 0;"><strong>Document :</strong> ${escapeHtml(document.name)}</p>
            <p style="margin: 5px 0 0 0;"><strong>Type :</strong> ${escapeHtml(document.type)}</p>
          </div>
          ${data.message ? `<p style="margin: 20px 0;">${escapeHtmlMultiline(data.message)}</p>` : ""}
          <div style="margin: 30px 0;">
            <a href="${safeHref(fullShareUrl)}" 
               style="display: inline-block; padding: 12px 24px; background: #3E4E6F; color: white; text-decoration: none; border-radius: 6px; font-weight: bold;">
              Télécharger le document
            </a>
          </div>
          ${data.createShareLink && data.shareExpiresInDays ? `<p style="color: #666; font-size: 12px;">Ce lien expirera dans ${data.shareExpiresInDays} jour(s).</p>` : ""}
          <p style="color: #666; font-size: 12px; margin-top: 30px;">
            Si vous n'avez pas demandé ce document, vous pouvez ignorer cet email.
          </p>
        </div>
      `,
    }

    // Envoyer l'email
    await sendEmailNotification(
      {
        template: emailTemplate,
        trigger: "DOCUMENT_SHARED",
      },
      [
        {
          email: data.recipientEmail,
          name: data.recipientName,
        },
      ],
      {} as any, // workflow context non nécessaire ici
      {
        stepKey: "document_share",
        saleId: "",
        documentName: document.name,
        documentType: document.type,
        senderName: user.name || user.email,
        shareUrl: fullShareUrl,
      }
    )

    return {
      success: true,
      message: "Document envoyé avec succès",
      shareUrl: fullShareUrl,
    }
  } catch (error: any) {
    console.error("Error sending document copy:", error)
    return { error: error.message || "Erreur lors de l'envoi du document" }
  }
}

/**
 * Envoie plusieurs documents par email (copie groupée)
 */
export async function sendDocumentsCopy(data: {
  documentIds: string[]
  recipientEmail: string
  recipientName?: string
  message?: string
  createShareLinks?: boolean
  shareExpiresInDays?: number
}) {
  try {
    const user = await getSessionUser()
    await assertPermission(user.id, "trading:documents:read")

    if (data.documentIds.length === 0) {
      return { error: "Aucun document sélectionné" }
    }

    // Récupérer tous les documents
    const documents = await prisma.document.findMany({
      where: {
        id: { in: data.documentIds },
        businessUnit: "TRADING",
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    })

    if (documents.length === 0) {
      return { error: "Aucun document trouvé" }
    }
    for (const document of documents) {
      if (!(await canReadDocument(user, document))) return { error: "Aucun document trouvé" }
    }

    // Créer des liens de partage pour chaque document si demandé
    const shareUrls: string[] = []
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.VERCEL_URL || "http://localhost:3000"

    for (const document of documents) {
      if (data.createShareLinks) {
        const expiresAt = data.shareExpiresInDays
          ? new Date(Date.now() + data.shareExpiresInDays * 24 * 60 * 60 * 1000)
          : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)

        const shareResult = await createDocumentShare({
          documentId: document.id,
          isPublic: true,
          expiresAt,
          downloadLimit: 1,
        })

        if (shareResult.publicUrl) {
          shareUrls.push(shareResult.publicUrl.startsWith("http") ? shareResult.publicUrl : `${baseUrl}${shareResult.publicUrl}`)
        } else {
          shareUrls.push(document.url)
        }
      } else {
        shareUrls.push(document.url)
      }
    }

    // Construire le template d'email avec liste de documents
    const documentsList = documents
      .map(
        (doc, index) => `
      <div style="background: #f5f5f5; padding: 10px; border-radius: 6px; margin: 10px 0;">
        <p style="margin: 0;"><strong>${escapeHtml(doc.name)}</strong> (${escapeHtml(doc.type)})</p>
        <a href="${safeHref(shareUrls[index])}" style="color: #3E4E6F; font-size: 12px;">Télécharger</a>
      </div>
    `
      )
      .join("")

    const emailTemplate = {
      subject: `${documents.length} document(s) partagé(s)`,
      body: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #3E4E6F;">Documents partagés</h2>
          <p>Bonjour ${escapeHtml(data.recipientName || data.recipientEmail)},</p>
          <p>${escapeHtml(user.name || user.email)} vous a partagé ${documents.length} document(s) :</p>
          ${documentsList}
          ${data.message ? `<p style="margin: 20px 0;">${escapeHtmlMultiline(data.message)}</p>` : ""}
          ${data.createShareLinks && data.shareExpiresInDays ? `<p style="color: #666; font-size: 12px;">Ces liens expireront dans ${data.shareExpiresInDays} jour(s).</p>` : ""}
          <p style="color: #666; font-size: 12px; margin-top: 30px;">
            Si vous n'avez pas demandé ces documents, vous pouvez ignorer cet email.
          </p>
        </div>
      `,
    }

    // Envoyer l'email
    await sendEmailNotification(
      {
        template: emailTemplate,
        trigger: "DOCUMENTS_SHARED",
      },
      [
        {
          email: data.recipientEmail,
          name: data.recipientName,
        },
      ],
      {} as any,
      {
        stepKey: "documents_share",
        saleId: "",
        documentsCount: documents.length,
        senderName: user.name || user.email,
      }
    )

    return {
      success: true,
      message: `${documents.length} document(s) envoyé(s) avec succès`,
      shareUrls,
    }
  } catch (error: any) {
    console.error("Error sending documents copy:", error)
    return { error: error.message || "Erreur lors de l'envoi des documents" }
  }
}

