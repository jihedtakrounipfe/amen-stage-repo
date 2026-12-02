"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { replyShopRequest } from "@/app/actions/amen-shop-admin"

export function ShopRequestReplyForm({
  id,
  existingReply,
}: {
  id: string
  existingReply?: string | null
}) {
  const router = useRouter()
  const [reply, setReply] = useState(existingReply || "")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  return (
    <form
      className="mt-4 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
      onSubmit={(event) => {
        event.preventDefault()
        setError(null)
        const formData = new FormData()
        formData.set("id", id)
        formData.set("reply", reply)
        start(async () => {
          const result = await replyShopRequest(formData)
          if (!result.ok) {
            setError(result.error)
            return
          }
          router.refresh()
        })
      }}
    >
      <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
        Réponse au client
      </label>
      <textarea
        value={reply}
        onChange={(event) => setReply(event.target.value)}
        rows={3}
        placeholder="Ex. : Nous avons bien reçu votre demande, voici notre proposition…"
        className="w-full rounded border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-orange-400"
      />
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded bg-[#020d1e] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Envoi…" : existingReply ? "Mettre à jour la réponse" : "Envoyer la réponse"}
      </button>
      <p className="text-[11px] text-slate-400">
        Le client reçoit une notification dans son compte et un e-mail.
      </p>
    </form>
  )
}
