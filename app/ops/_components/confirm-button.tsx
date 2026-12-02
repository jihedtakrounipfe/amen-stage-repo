"use client"

export function OpsConfirmButton({
  children,
  tone = "neutral",
  formAction,
  name,
  value,
  confirm,
}: {
  children: React.ReactNode
  tone?: "neutral" | "danger" | "primary"
  formAction?: (formData: FormData) => void | Promise<void>
  name?: string
  value?: string
  confirm?: string
}) {
  const toneClass =
    tone === "danger"
      ? "border-red-200 text-red-700 hover:bg-red-50"
      : tone === "primary"
        ? "border-[#7c3aed]/30 bg-[#7c3aed] text-white hover:bg-[#5b21b6]"
        : "border-[#e2e8f0] text-[#0f172a] hover:bg-[#f8fafc]"
  return (
    <button
      type="submit"
      formAction={formAction}
      name={name}
      value={value}
      onClick={
        confirm
          ? (event) => {
              if (!window.confirm(confirm)) event.preventDefault()
            }
          : undefined
      }
      className={`inline-flex min-h-9 items-center rounded-lg border px-3 text-xs font-semibold ${toneClass}`}
    >
      {children}
    </button>
  )
}
