"use client"

import { useActionState, useEffect, useRef } from "react"
import { useFormStatus } from "react-dom"
import { CheckCircle2, AlertCircle } from "lucide-react"
import { useDrawer } from "./drawer"

function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`}
      aria-hidden
    />
  )
}

function SubmitButton({
  label,
  pendingLabel,
  tone,
  full,
  big = false,
}: {
  label: string
  pendingLabel: string
  tone: "primary" | "danger" | "neutral"
  full: boolean
  big?: boolean
}) {
  const { pending } = useFormStatus()
  const look =
    tone === "danger"
      ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200 hover:bg-rose-100"
      : tone === "neutral"
        ? "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"
        : "bg-violet-600 text-white shadow-sm shadow-violet-600/20 hover:bg-violet-700"

  return (
    <button
      type="submit"
      disabled={pending}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition disabled:opacity-60 ${big ? "min-h-14 w-full rounded-2xl px-6 text-lg" : "min-h-11 rounded-xl px-5 text-sm"} ${look} ${full ? "w-full" : ""}`}
    >
      {pending ? <Spinner /> : null}
      {pending ? pendingLabel : label}
    </button>
  )
}

export function OpsForm({
  action,
  submit,
  children,
  tone = "primary",
  compact,
  pendingLabel = "Enregistrement…",
  resetOnSuccess = true,
  big = false,
}: {
  action: (formData: FormData) => Promise<{ ok: boolean; error?: string }>
  submit: string
  children: React.ReactNode
  tone?: "primary" | "danger" | "neutral"
  compact?: boolean
  pendingLabel?: string
  resetOnSuccess?: boolean
  /** Gros bouton pleine largeur (écrans du vendeur). */
  big?: boolean
}) {
  const drawer = useDrawer()
  const formRef = useRef<HTMLFormElement>(null)
  const [state, formAction, pending] = useActionState(
    async (_previous: { ok: boolean; error?: string; at?: number } | null, formData: FormData) => ({
      ...(await action(formData)),
      at: Date.now(),
    }),
    null,
  )

  // Dans un panneau latéral : on referme après un enregistrement réussi.
  useEffect(() => {
    if (!state?.ok) return
    if (drawer) {
      const id = window.setTimeout(() => drawer.close(), 700)
      return () => window.clearTimeout(id)
    }
    if (resetOnSuccess && !compact) formRef.current?.reset()
  }, [state, drawer, resetOnSuccess, compact])

  return (
    <form
      ref={formRef}
      action={formAction}
      aria-busy={pending}
      className={`relative ${compact ? "space-y-2.5" : "space-y-4"} ${pending ? "pointer-events-none" : ""}`}
    >
      {children}
      {state && !state.ok ? (
        <p className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {state.error || "L’opération a échoué."}
        </p>
      ) : null}
      {state?.ok ? (
        <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-700">
          <CheckCircle2 className="h-4 w-4" /> Enregistré
        </p>
      ) : null}
      <SubmitButton label={submit} pendingLabel={pendingLabel} tone={tone} full={Boolean(drawer)} big={big} />
    </form>
  )
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="text-[13px] font-medium text-slate-700">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-slate-500">{hint}</span> : null}
    </label>
  )
}

/** Grille de champs : 1 colonne sur téléphone, 2 au-delà. */
export function FieldGrid({ children, cols = 2 }: { children: React.ReactNode; cols?: 2 | 3 }) {
  return <div className={`grid gap-4 ${cols === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>{children}</div>
}

export const fieldClass =
  "mt-1.5 block w-full min-h-11 rounded-xl border-0 bg-white px-3.5 py-2.5 text-base text-slate-900 shadow-sm ring-1 ring-inset ring-slate-200 outline-none transition placeholder:text-slate-400 focus:ring-2 focus:ring-violet-500 sm:text-sm"
