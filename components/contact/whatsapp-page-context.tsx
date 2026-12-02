import type { WhatsAppChannel, WhatsAppSiteId } from "@/lib/whatsapp-messages"

/** Marqueur invisible : le bouton WhatsApp flottant lit la fiche courante (ID + lien). */
export function WhatsAppPageContext({
  itemId,
  pageUrl,
  subject,
  versionLabel,
  channel,
  site,
}: {
  itemId: string
  pageUrl: string
  /** Libellé court optionnel (ex. Toyota RAV4 2025). */
  subject?: string
  versionLabel?: string
  channel?: WhatsAppChannel
  site?: WhatsAppSiteId
}) {
  return (
    <span
      className="hidden"
      data-whatsapp-context
      data-whatsapp-item-id={itemId}
      data-whatsapp-page-url={pageUrl}
      data-whatsapp-subject={subject}
      data-whatsapp-version={versionLabel}
      data-whatsapp-channel={channel}
      data-whatsapp-site={site}
      aria-hidden
    />
  )
}
