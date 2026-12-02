"use client"

import { useEffect, useState, useTransition } from "react"
import { reportShopIssue } from "@/app/actions/tritonis-shop-store"
import { SHOP_ISSUE_TOPICS } from "@/lib/tritonis-shop-issues"

export function TritonisShopReportForm({
  defaultName = "",
  defaultEmail = "",
  defaultPhone = "",
}: {
  defaultName?: string
  defaultEmail?: string
  defaultPhone?: string
}) {
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [pageUrl, setPageUrl] = useState("")
  const [pending, start] = useTransition()

  useEffect(() => {
    setPageUrl(document.referrer || window.location.href)
  }, [])

  function onSubmit(formData: FormData) {
    setError(null)
    start(async () => {
      const result = await reportShopIssue(formData)
      if (!result.ok) {
        setError(result.error)
        return
      }
      setSent(true)
    })
  }

  if (sent) {
    return (
      <div className="ts-store-card p-6">
        <p className="text-base font-semibold">Signalement envoyé</p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--ts-ink-soft)]">
          Merci. Nous avons bien reçu votre message et nous vous recontacterons si besoin.
        </p>
      </div>
    )
  }

  return (
    <form action={onSubmit} className="ts-store-form relative">
      <label className="ts-hp" aria-hidden="true">
        Site web
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <input type="hidden" name="pageUrl" value={pageUrl} />
      <label>
        Type de problème
        <select name="topic" required defaultValue="">
          <option value="" disabled>
            Choisir…
          </option>
          {SHOP_ISSUE_TOPICS.map((topic) => (
            <option key={topic.value} value={topic.value}>
              {topic.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Nom
        <input name="name" required defaultValue={defaultName} autoComplete="name" />
      </label>
      <label>
        E-mail
        <input name="email" type="email" required defaultValue={defaultEmail} autoComplete="email" />
      </label>
      <label>
        Téléphone (optionnel)
        <input name="phone" type="tel" defaultValue={defaultPhone} autoComplete="tel" />
      </label>
      <label>
        N° de commande (optionnel)
        <input name="orderNumber" autoComplete="off" placeholder="TS-…" />
      </label>
      <label>
        Description
        <textarea name="message" required minLength={12} rows={5} placeholder="Expliquez ce qui ne va pas." />
      </label>
      {error ? <p className="ts-store-error">{error}</p> : null}
      <button type="submit" className="ts-btn-accent w-full sm:w-auto" disabled={pending}>
        {pending ? "Envoi…" : "Envoyer le signalement"}
      </button>
    </form>
  )
}
