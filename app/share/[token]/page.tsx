import { cookies } from "next/headers"
import { notFound, redirect } from "next/navigation"
import { getDocumentShareByToken, validateShareAccess } from "@/app/actions/document-share"
import { sharePageModel, shareUnlockCookieName } from "@/lib/share-access"
import { verifyShareUnlockCookie } from "@/app/actions/document-share"
import { ShareDocumentView } from "./_components/ShareDocumentView"

interface SharePageProps {
  params: Promise<{ token: string }>
  searchParams: Promise<{ password?: string }>
}

export default async function SharePage({ params, searchParams }: SharePageProps) {
  const { token } = await params
  const query = await searchParams
  if (query.password) redirect(`/share/${token}`)

  // Récupérer le partage
  const shareResult = await getDocumentShareByToken(token)

  if (shareResult.error || !shareResult.share) {
    notFound()
  }

  const share = shareResult.share
  const model = sharePageModel(share)

  // Si un mot de passe est requis, valider l'accès
  if (share.password) {
    const jar = await cookies()
    const unlocked = await verifyShareUnlockCookie(token, jar.get(shareUnlockCookieName(token))?.value)
    if (!unlocked) {
      return <ShareDocumentView share={model} requiresPassword={true} />
    }
  }

  {
    const validation = await validateShareAccess(token, undefined, {
      unlockVerified: true,
    })

    if (!validation.valid) {
      return <ShareDocumentView share={model} requiresPassword={false} error={validation.error} />
    }
  }

  return <ShareDocumentView share={model} requiresPassword={false} />
}

