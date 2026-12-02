"use client"

import { useEffect, useState, useTransition } from "react"
import { trackShopShipment } from "@/app/actions/tritonis-shop-store"
import { ORDER_STATUS_LABEL } from "@/lib/tritonis-shop-commerce"

type Result = Awaited<ReturnType<typeof trackShopShipment>>

export function TritonisShopTrackForm({ initialCode = "" }: { initialCode?: string }) {
  const [code, setCode] = useState(initialCode)
  const [result, setResult] = useState<Result>(null)
  const [empty, setEmpty] = useState(false)
  const [pending, start] = useTransition()

  useEffect(() => {
    if (!initialCode) return
    start(async () => {
      const data = await trackShopShipment(initialCode)
      setResult(data)
      setEmpty(!data)
    })
  }, [initialCode])

  function search(formData?: FormData) {
    const value = String(formData?.get("tracking") || code).trim()
    start(async () => {
      const data = await trackShopShipment(value)
      setResult(data)
      setEmpty(!data)
    })
  }

  return (
    <div className="space-y-8">
      <form
        className="flex flex-col gap-3 sm:flex-row"
        action={search}
        onSubmit={(e) => {
          e.preventDefault()
          search()
        }}
      >
        <input
          name="tracking"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="TRK-XXXXXXXX"
          className="h-12 flex-1 rounded-full border border-[var(--ts-line)] bg-[var(--ts-bg-card)] px-5"
        />
        <button type="submit" className="ts-btn-accent" disabled={pending}>
          {pending ? "Recherche…" : "Suivre"}
        </button>
      </form>

      {empty ? (
        <p className="rounded-xl border border-[var(--ts-line)] p-4 text-sm text-[var(--ts-muted)]">
          Aucun colis trouvé pour ce numéro. Vérifiez le code reçu par e-mail ou dans votre compte.
        </p>
      ) : null}

      {result ? (
        <div className="ts-store-card">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--ts-brand)]">
            {result.trackingNumber}
          </p>
          <h2 className="mt-2 text-xl font-semibold">
            Commande {result.order.number} — {ORDER_STATUS_LABEL[result.order.status]}
          </h2>
          <p className="mt-1 text-sm text-[var(--ts-muted)]">
            {result.order.shippingCity}, {result.order.shippingCountry} · {result.carrier}
          </p>
          <ol className="ts-track-timeline mt-6">
            {result.events.map((event) => (
              <li key={event.id}>
                <p className="font-medium">{ORDER_STATUS_LABEL[event.status]}</p>
                <p className="text-sm text-[var(--ts-muted)]">{event.message}</p>
                <p className="text-xs text-[var(--ts-muted)]">
                  {new Date(event.createdAt).toLocaleString("fr-CA")}
                </p>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </div>
  )
}
