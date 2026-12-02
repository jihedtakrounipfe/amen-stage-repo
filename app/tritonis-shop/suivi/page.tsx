import { TritonisShopTrackForm } from "@/components/tritonis-shop/track-form"

export const dynamic = "force-dynamic"

export default async function TritonisShopTrackPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>
}) {
  const { code } = await searchParams
  return (
    <main className="ts-section">
      <div className="ts-container max-w-2xl">
        <p className="ts-eyebrow">Livraison</p>
        <h1 className="ts-heading-sm mt-2">Suivi de colis</h1>
        <p className="mt-3 text-sm text-[var(--ts-muted)]">
          Entrez le numéro de suivi reçu après commande (format TRK-…).
        </p>
        <div className="mt-8">
          <TritonisShopTrackForm initialCode={code || ""} />
        </div>
      </div>
    </main>
  )
}
