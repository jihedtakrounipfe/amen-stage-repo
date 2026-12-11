"use server"

import { prisma } from "@/lib/prisma"
import { getSessionUser, assertPermission } from "@/lib/rbac"
import { revalidatePath } from "next/cache"
import { headers } from "next/headers"
import { randomBytes } from "crypto"
import bcrypt from "bcryptjs"
import { forwardedClientIp, guardedLogin, LOGIN_LOCKED_MESSAGE, scopedThrottleKeys } from "@/lib/appsec-login-guard"

/**
 * Génère un token public sécurisé
 */
function generatePublicToken(): string {
  return randomBytes(32).toString("base64url")
}

/**
 * Génère un token d'accès pour un client
 */
export async function generateClientAccessToken(data: {
  clientId: string
  saleId?: string
  dossierId?: string
  expiresInDays?: number
}) {
  try {
    const user = await getSessionUser()
    // Seuls les admins et agents peuvent créer des tokens
    if (user.role !== "ADMIN" && user.role !== "AGENT") {
      return { error: "Non autorisé" }
    }

    // Vérifier que le client existe
    const client = await prisma.user.findUnique({
      where: { id: data.clientId },
    })

    if (!client) {
      return { error: "Client introuvable" }
    }

    // Vérifier que la vente existe si fournie
    if (data.saleId) {
      const sale = await prisma.sale.findUnique({
        where: { id: data.saleId },
      })
      if (!sale) {
        return { error: "Vente introuvable" }
      }
      if (sale.clientId !== data.clientId) {
        return { error: "La vente n'appartient pas à ce client" }
      }
    }

    // Vérifier que le dossier existe si fourni
    if (data.dossierId) {
      const dossier = await prisma.dossier.findUnique({
        where: { id: data.dossierId },
      })
      if (!dossier) {
        return { error: "Dossier introuvable" }
      }
      if (dossier.userId !== data.clientId) {
        return { error: "Le dossier n'appartient pas à ce client" }
      }
    }

    // Générer le token
    const token = generatePublicToken()
    const expiresInDays = data.expiresInDays || 90
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + expiresInDays)

    const accessToken = await prisma.clientAccessToken.create({
      data: {
        token,
        clientId: data.clientId,
        saleId: data.saleId || null,
        dossierId: data.dossierId || null,
        expiresAt,
        createdById: user.id,
      },
      include: {
        client: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
        sale: {
          select: {
            id: true,
            saleNumber: true,
          },
        },
        dossier: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    })

    return {
      success: true,
      token: accessToken,
      accessUrl: `/amen/access/${token}`,
    }
  } catch (error: any) {
    console.error("Error generating client access token:", error)
    return { error: error.message || "Erreur lors de la génération du token" }
  }
}

/**
 * Authentifie un client avec email/password et génère un token d'accès
 * Cette fonction ne crée PAS de session NextAuth pour éviter les conflits avec les sessions admin
 */
export async function authenticateClientAndGenerateToken(
  email: string | null | undefined,
  password: string | null | undefined
) {
  // Validation stricte des paramètres d'entrée
  if (email === null || email === undefined || password === null || password === undefined) {
    return { error: "Email et mot de passe requis" }
  }
  
  if (typeof email !== "string" || typeof password !== "string") {
    return { error: "Email et mot de passe doivent être des chaînes de caractères" }
  }
  
  const trimmedEmail = email.trim()
  const trimmedPassword = password.trim()
  
  if (trimmedEmail === "" || trimmedPassword === "") {
    return { error: "Email et mot de passe requis" }
  }

  try {

    const requestHeaders = await headers()
    const ip = forwardedClientIp(requestHeaders.get("x-forwarded-for"), requestHeaders.get("x-real-ip"))
    const attempt = await guardedLogin(scopedThrottleKeys("amen-client", trimmedEmail, ip), async () => {
      const found = await prisma.user.findUnique({
        where: { email: trimmedEmail },
      })
      const hashedPassword = typeof found?.password === "string" ? found.password.trim() : ""
      if (!found || !hashedPassword) return null
      try {
        return (await bcrypt.compare(trimmedPassword, hashedPassword)) ? found : null
      } catch (bcryptError: any) {
        console.error("Bcrypt compare error:", bcryptError)
        return null
      }
    })

    if (attempt.status === "locked") {
      return { error: LOGIN_LOCKED_MESSAGE }
    }
    if (attempt.status !== "ok") {
      return { error: "Email ou mot de passe incorrect" }
    }
    const user = attempt.value

    // Empêcher les admins et agents de se connecter comme clients (après le mot de passe : pas d'énumération des comptes staff)
    if (user.role === "ADMIN" || user.role === "AGENT") {
      return { error: "Les administrateurs doivent utiliser la page de connexion admin" }
    }

    // Trouver une opération active pour ce client
    const activeOperation = await prisma.dossier.findFirst({
      where: {
        userId: user.id,
        businessUnit: "AMEN",
      },
      orderBy: { updatedAt: "desc" },
    })

    const sale = await prisma.sale.findFirst({
      where: {
        clientId: user.id,
      },
      orderBy: { updatedAt: "desc" },
    })

    // Vérifier si un token existe déjà et est valide
    const existingToken = await prisma.clientAccessToken.findFirst({
      where: {
        clientId: user.id,
        saleId: sale?.id || undefined,
        dossierId: activeOperation?.id || undefined,
        expiresAt: {
          gt: new Date(),
        },
      },
      orderBy: { createdAt: "desc" },
    })

    if (existingToken && existingToken.token) {
      const operationId = sale?.id || activeOperation?.id
      const result: { success: boolean; token: string; operationId?: string } = {
        success: true,
        token: String(existingToken.token),
      }
      if (operationId) {
        result.operationId = String(operationId)
      }
      return result
    }

    // Générer un nouveau token
    const token = generatePublicToken()
    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 90) // 90 jours

    const accessToken = await prisma.clientAccessToken.create({
      data: {
        token,
        clientId: user.id,
        saleId: sale?.id || null,
        dossierId: activeOperation?.id || null,
        expiresAt,
        createdById: user.id, // Le client se crée son propre token
      },
    })

    if (!accessToken || !accessToken.token) {
      return { error: "Erreur lors de la création du token" }
    }

    const operationId = sale?.id || activeOperation?.id
    const result: { success: boolean; token: string; operationId?: string } = {
      success: true,
      token: String(accessToken.token),
    }
    if (operationId) {
      result.operationId = String(operationId)
    }
    return result
  } catch (error: unknown) {
    console.error("Error authenticating client:", error)
    let errorMessage = "Erreur lors de l'authentification"
    
    if (error instanceof Error) {
      errorMessage = error.message
    } else if (typeof error === "string") {
      errorMessage = error
    } else if (error && typeof error === "object" && "message" in error) {
      errorMessage = String((error as any).message)
    }
    
    return { error: errorMessage }
  }
}

/**
 * Valide un token d'accès client
 */
export async function validateClientAccessToken(token: string) {
  try {
    const accessToken = await prisma.clientAccessToken.findUnique({
      where: { token },
      include: {
        client: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
        sale: {
          select: {
            id: true,
            saleNumber: true,
            status: true,
          },
        },
        dossier: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    })

    if (!accessToken) {
      return { valid: false, error: "Token invalide" }
    }

    // Vérifier l'expiration
    if (new Date(accessToken.expiresAt) < new Date()) {
      return { valid: false, error: "Token expiré" }
    }

    // Mettre à jour les statistiques d'accès
    await prisma.clientAccessToken.update({
      where: { id: accessToken.id },
      data: {
        lastAccessedAt: new Date(),
        accessCount: { increment: 1 },
        usedAt: accessToken.usedAt || new Date(),
      },
    })

    return { valid: true, token: accessToken }
  } catch (error: any) {
    console.error("Error validating client access token:", error)
    return { valid: false, error: error.message || "Erreur lors de la validation" }
  }
}

/**
 * Récupère les données complètes de l'opération (Sale + Workflow + Dossier)
 */
export async function getClientOperationByToken(token: string) {
  try {
    const validation = await validateClientAccessToken(token)
    
    if (!validation.valid || !validation.token) {
      return { error: validation.error || "Token invalide" }
    }

    const accessToken = validation.token
    const clientId = accessToken.clientId
    const saleId = accessToken.saleId
    const dossierId = accessToken.dossierId

    // Récupérer la vente avec workflow si disponible
    let sale = null
    let workflow = null
    if (saleId) {
      sale = await prisma.sale.findUnique({
        where: { id: saleId },
        include: {
          vehicle: true,
          product: true,
          client: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
          workflow: {
            include: {
              documents: {
                orderBy: { createdAt: "desc" },
              },
            },
          },
        },
      })
      workflow = sale?.workflow || null
    }

    // Récupérer le dossier si disponible
    let dossier = null
    if (dossierId) {
      dossier = await prisma.dossier.findUnique({
        where: { id: dossierId },
        include: {
          vehicle: true,
          documents: {
            orderBy: { createdAt: "desc" },
          },
          user: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
      })
    }

    // Si pas de saleId ni dossierId, chercher toutes les opérations du client
    if (!saleId && !dossierId) {
      // Récupérer la première vente ou le premier dossier du client
      sale = await prisma.sale.findFirst({
        where: { clientId },
        include: {
          vehicle: true,
          product: true,
          client: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
          workflow: {
            include: {
              documents: {
                orderBy: { createdAt: "desc" },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      })
      workflow = sale?.workflow || null

      if (!sale) {
        dossier = await prisma.dossier.findFirst({
          where: { userId: clientId, businessUnit: "AMEN" },
          include: {
            vehicle: true,
            documents: {
              orderBy: { createdAt: "desc" },
            },
            user: {
              select: {
                id: true,
                email: true,
                name: true,
              },
            },
          },
          orderBy: { createdAt: "desc" },
        })
      }
    }

    // Déterminer l'ID de l'opération (saleId ou dossierId)
    const operationId = saleId || dossierId || sale?.id || dossier?.id

    return {
      success: true,
      operationId,
      sale,
      workflow,
      dossier,
      client: accessToken.client,
    }
  } catch (error: any) {
    console.error("Error getting client operation by token:", error)
    return { error: error.message || "Erreur lors de la récupération de l'opération" }
  }
}

/**
 * Révoque un token d'accès
 */
export async function revokeClientAccessToken(tokenId: string) {
  try {
    const user = await getSessionUser()
    if (user.role !== "ADMIN" && user.role !== "AGENT") {
      return { error: "Non autorisé" }
    }

    const token = await prisma.clientAccessToken.findUnique({
      where: { id: tokenId },
    })

    if (!token) {
      return { error: "Token introuvable" }
    }

    await prisma.clientAccessToken.delete({
      where: { id: tokenId },
    })

    revalidatePath("/admin/amen/clients")
    revalidatePath("/admin/trading/clients")

    return { success: true }
  } catch (error: any) {
    console.error("Error revoking client access token:", error)
    return { error: error.message || "Erreur lors de la révocation du token" }
  }
}

/**
 * Récupère tous les tokens d'un client
 */
export async function getClientAccessTokens(clientId: string) {
  try {
    const user = await getSessionUser()
    if (user.role !== "ADMIN" && user.role !== "AGENT") {
      return { error: "Non autorisé" }
    }

    const tokens = await prisma.clientAccessToken.findMany({
      where: { clientId },
      include: {
        sale: {
          select: {
            id: true,
            saleNumber: true,
          },
        },
        dossier: {
          select: {
            id: true,
            status: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    return { success: true, tokens }
  } catch (error: any) {
    console.error("Error fetching client access tokens:", error)
    return { error: error.message || "Erreur lors de la récupération des tokens" }
  }
}
