import { redirect } from "next/navigation"
import { validateClientAccessToken, getClientOperationByToken } from "@/app/actions/client-access-token"
import { isOperationCompleted } from "@/app/actions/client-operation-status"
import { cookies } from "next/headers"

export default async function ClientAccessTokenPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const cookieStore = await cookies()

  // Valider le token
  const validation = await validateClientAccessToken(token)

  if (!validation.valid || !validation.token) {
    // Rediriger vers la page de saisie avec une erreur
    redirect(`/amen/access?error=${encodeURIComponent(validation.error || "Token invalide")}`)
  }

  // Stocker le token dans un cookie sécurisé
  cookieStore.set("client_access_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 90, // 90 jours
    path: "/",
  })

  // Récupérer les données de l'opération
  const operationData = await getClientOperationByToken(token)

  if (operationData.error || !operationData.operationId) {
    redirect(`/amen/access?error=${encodeURIComponent("Impossible de récupérer l'opération")}`)
  }

  // Vérifier si l'opération est terminée
  const operationStatus = await isOperationCompleted(operationData.operationId)
  if (operationStatus.completed) {
    redirect("/amen/operation/completed")
  }

  // Rediriger vers la page de suivi
  redirect(`/amen/operation/${operationData.operationId}`)
}
