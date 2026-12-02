"use client"

import { useState } from "react"
import { Trash2 } from "lucide-react"
import { OpsDrawer } from "./drawer"

/** Actions d'une ligne : « Modifier » ouvre un panneau latéral, les actions sensibles restent à côté. */
export function OpsRowActions({
  editLabel = "Modifier",
  editTitle,
  editContent,
  dangerAction,
  secondaryAction,
  extra,
}: {
  editLabel?: string
  editTitle?: string
  editContent?: React.ReactNode
  dangerAction?: React.ReactNode
  secondaryAction?: React.ReactNode
  extra?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {editContent ? (
        <OpsDrawer label={editLabel} title={editTitle || editLabel} variant="secondary" size="sm" icon="edit">
          {editContent}
        </OpsDrawer>
      ) : null}
      {secondaryAction}
      {dangerAction}
      {extra}
    </div>
  )
}

export function OpsDangerSubmit({
  action,
  id,
  label = "Supprimer",
  confirm = "Confirmer cette action ?",
  name = "id",
  iconOnly = false,
}: {
  action: (formData: FormData) => Promise<{ ok: boolean; error?: string }>
  id: string
  label?: string
  confirm?: string
  name?: string
  /** Bouton-icône carré (le libellé devient la bulle d'aide). */
  iconOnly?: boolean
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <form
      action={async (formData) => {
        if (!window.confirm(confirm)) return
        setPending(true)
        setError(null)
        const result = await action(formData)
        setPending(false)
        if (!result.ok) setError(result.error || "Échec")
      }}
      className="inline"
    >
      <input type="hidden" name={name} value={id} />
      <button
        type="submit"
        disabled={pending}
        title={iconOnly ? label : undefined}
        aria-label={iconOnly ? label : undefined}
        className={`inline-flex items-center gap-1.5 rounded-lg text-xs font-semibold text-rose-600 ring-1 ring-inset ring-rose-200 transition hover:bg-rose-50 disabled:opacity-60 ${iconOnly ? "h-9 w-9 justify-center" : "min-h-9 px-3"}`}
      >
        {pending ? (
          <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-rose-600 border-r-transparent" />
        ) : (
          <Trash2 className="h-3.5 w-3.5" />
        )}
        {iconOnly ? null : pending ? "…" : label}
      </button>
      {error ? <p className="mt-1 text-[11px] text-rose-700">{error}</p> : null}
    </form>
  )
}
