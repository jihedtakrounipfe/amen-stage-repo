import { notFound, redirect } from "next/navigation"
import { getDocumentShareByToken, validateShareAccess, incrementShareDownloadCount } from "@/app/actions/document-share"
import { ShareDocumentView } from "./_components/ShareDocumentView"

interface SharePageProps {
  params: Promise<{ token: string }>
  searchParams: Promise<{ password?: string }>
}

export default async function SharePage({ params, searchParams }: SharePageProps) {
  const { token } = await params
  const { password } = await searchParams

  // Récupérer le partage
  const shareResult = await getDocumentShareByToken(token)

  if (shareResult.error || !shareResult.share) {
    notFound()
  }

  const share = shareResult.share

  // Si un mot de passe est requis, valider l'accès
  if (share.password) {
    if (!password) {
      // Afficher le formulaire de mot de passe
      return <ShareDocumentView share={share} requiresPassword={true} />
    }

    const validation = await validateShareAccess(token, password)

    if (!validation.valid) {
      return <ShareDocumentView share={share} requiresPassword={true} error={validation.error} />
    }
  } else {
    // Valider l'accès même sans mot de passe (expiration, limite)
    const validation = await validateShareAccess(token)

    if (!validation.valid) {
      return <ShareDocumentView share={share} requiresPassword={false} error={validation.error} />
    }
  }

  // Afficher le document
  return <ShareDocumentView share={share} requiresPassword={false} />
}

