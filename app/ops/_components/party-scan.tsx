"use client"

import { useEffect, useRef, useState } from "react"
import { Camera, FileUp, Loader2, ScanText } from "lucide-react"

type Kind = "PATENTE" | "RNE" | "CIN_RECTO" | "CIN_VERSO"
const KINDS: Array<{ value: Kind; label: string }> = [
  { value: "PATENTE", label: "Patente" },
  { value: "RNE", label: "RNE" },
  { value: "CIN_RECTO", label: "CIN recto" },
  { value: "CIN_VERSO", label: "CIN verso" },
]

const LABELS: Record<string, string> = {
  name: "Nom",
  taxId: "Matricule fiscal",
  rne: "N° RNE",
  cin: "CIN",
  managerName: "Nom et prénom du gérant",
  contactName: "Contact",
  address: "Adresse",
  governorate: "Gouvernorat",
  delegation: "Délégation",
  city: "Localité",
  phone: "Téléphone",
}

export type ScanDoc = { id: string; kind: string; createdAt: Date | string }

/** Réduit une photo de téléphone (souvent 4 à 8 Mo) à une image nette et légère. */
export async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85))
    if (!blob || (blob.size >= file.size && ["image/jpeg", "image/png", "image/webp"].includes(file.type))) return file
    return new File([blob], file.name.replace(/\.[a-z0-9]+$/i, "") + ".jpg", { type: "image/jpeg" })
  } catch {
    return file
  }
}

function fieldOf(form: HTMLFormElement, name: string) {
  const element = form.elements.namedItem(name)
  return element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement ? element : null
}

function setField(field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, value: string) {
  const proto = field instanceof HTMLSelectElement ? HTMLSelectElement.prototype : field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(field, value)
  field.dispatchEvent(new Event("input", { bubbles: true }))
  field.dispatchEvent(new Event("change", { bubbles: true }))
  field.classList.add("ring-2", "ring-emerald-400")
  window.setTimeout(() => field.classList.remove("ring-2", "ring-emerald-400"), 2500)
}

/**
 * « Remplir depuis une pièce » : photo ou fichier d'une patente, d'un RNE ou d'une CIN,
 * lu automatiquement pour pré-remplir les champs vides. La pièce est jointe au formulaire
 * et rangée dans la fiche à l'enregistrement.
 */
export function PartyScan({ target, docs = [] }: { target: "client" | "fournisseur"; docs?: ScanDoc[] }) {
  const root = useRef<HTMLDivElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const [kind, setKind] = useState<Kind>("PATENTE")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filled, setFilled] = useState<string[]>([])
  const [conflicts, setConflicts] = useState<Array<{ name: string; value: string; current: string }>>([])
  const [notes, setNotes] = useState<string | null>(null)
  const [attached, setAttached] = useState<Array<{ kind: Kind; file: File }>>([])
  const attachInputs = useRef<Partial<Record<Kind, HTMLInputElement | null>>>({})

  // Les pièces lues sont jointes au formulaire (champs photo_<KIND>), donc gardées à l'enregistrement.
  useEffect(() => {
    for (const item of KINDS) {
      const input = attachInputs.current[item.value]
      if (!input) continue
      try {
        const transfer = new DataTransfer()
        for (const entry of attached.filter((row) => row.kind === item.value)) transfer.items.add(entry.file)
        input.files = transfer.files
      } catch {
        // Navigateur trop ancien : la pièce devra être ajoutée dans « Pièces ».
      }
    }
  }, [attached])

  // Le formulaire est vidé après un enregistrement réussi : on oublie aussi les pièces jointes.
  useEffect(() => {
    const form = root.current?.closest("form")
    if (!form) return
    const clear = () => {
      setAttached([])
      setFilled([])
      setConflicts([])
      setNotes(null)
    }
    form.addEventListener("reset", clear)
    return () => form.removeEventListener("reset", clear)
  }, [])

  async function read(body: FormData, file?: File) {
    const form = root.current?.closest("form")
    if (!form) return
    setBusy(true)
    setError(null)
    setFilled([])
    setConflicts([])
    setNotes(null)
    try {
      body.set("target", target)
      const response = await fetch("/api/ops/party-scan", { method: "POST", body })
      const data = (await response.json().catch(() => ({ ok: false, error: "Réponse illisible" }))) as {
        ok: boolean
        error?: string
        values?: Record<string, string>
        scan?: { documentType: string; notes: string; activity: string }
      }
      if (file) setAttached((current) => [...current, { kind, file }])
      if (!data.ok || !data.values) throw new Error(data.error || "Lecture impossible")
      const done: string[] = []
      const differ: Array<{ name: string; value: string; current: string }> = []
      for (const [name, value] of Object.entries(data.values)) {
        const field = fieldOf(form, name)
        if (!field) continue
        const current = field.value.trim()
        if (!current || (field instanceof HTMLSelectElement && !current)) {
          setField(field, value)
          if (field.value) done.push(name)
        } else if (current.toLowerCase() !== value.toLowerCase()) differ.push({ name, value, current })
      }
      setFilled(done)
      setConflicts(differ)
      setNotes([data.scan?.activity ? `Activité : ${data.scan.activity}` : "", data.scan?.notes ?? ""].filter(Boolean).join(" · ") || null)
      if (!done.length && !differ.length) setError("Aucune information lisible. Reprenez la photo bien à plat, nette et sans reflet.")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Lecture impossible")
    } finally {
      setBusy(false)
    }
  }

  async function onFile(input: HTMLInputElement) {
    const original = input.files?.[0]
    input.value = ""
    if (!original) return
    const file = await shrink(original)
    if (file.size > 4 * 1024 * 1024) {
      setError("Fichier trop lourd (4 Mo maximum)")
      return
    }
    const body = new FormData()
    body.set("file", file)
    await read(body, file)
  }

  const readable = docs.filter((doc) => ["PATENTE", "RNE", "CIN_RECTO", "CIN_VERSO"].includes(doc.kind))

  return (
    <div ref={root} className="space-y-3 rounded-xl bg-violet-50/60 p-3 ring-1 ring-inset ring-violet-200">
      <div className="flex items-start gap-2">
        <ScanText className="mt-0.5 h-5 w-5 shrink-0 text-violet-600" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">Remplir depuis une pièce</p>
          <p className="text-xs text-slate-500">Photo ou fichier de la patente, du RNE ou de la CIN : les champs vides sont remplis, la pièce est gardée dans la fiche.</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {KINDS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setKind(item.value)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${
              kind === item.value ? "bg-violet-600 text-white ring-violet-600" : "bg-white text-slate-600 ring-slate-200 hover:ring-violet-300"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => camera.current?.click()}
          className="flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          {busy ? "Lecture…" : "Photographier"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => picker.current?.click()}
          className="flex items-center justify-center gap-2 rounded-lg bg-white px-3 py-2.5 text-sm font-semibold text-violet-700 ring-1 ring-inset ring-violet-200 disabled:opacity-50"
        >
          <FileUp className="h-4 w-4" /> Importer
        </button>
      </div>
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={(event) => onFile(event.currentTarget)} />
      <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(event) => onFile(event.currentTarget)} />
      {KINDS.map((item) => (
        <input
          key={item.value}
          ref={(element) => {
            attachInputs.current[item.value] = element
          }}
          type="file"
          multiple
          name={`photo_${item.value}`}
          className="hidden"
          tabIndex={-1}
          aria-hidden
        />
      ))}

      {readable.length ? (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-500">Pièces déjà reçues :</span>
          {readable.map((doc) => (
            <button
              key={doc.id}
              type="button"
              disabled={busy}
              onClick={() => {
                const body = new FormData()
                body.set("docId", doc.id)
                void read(body)
              }}
              className="rounded-full bg-white px-2.5 py-1 font-semibold text-violet-700 ring-1 ring-inset ring-violet-200 hover:bg-violet-100 disabled:opacity-50"
            >
              Lire : {KINDS.find((item) => item.value === doc.kind)?.label ?? doc.kind}
            </button>
          ))}
        </div>
      ) : null}

      {attached.length ? (
        <p className="text-xs text-slate-600">
          Jointe(s) à la fiche : {attached.map((row) => KINDS.find((item) => item.value === row.kind)?.label).join(", ")}
        </p>
      ) : null}
      {filled.length ? <p className="text-xs font-medium text-emerald-700">Rempli : {filled.map((name) => LABELS[name] ?? name).join(", ")}. Vérifiez avant d’enregistrer.</p> : null}
      {conflicts.length ? (
        <div className="space-y-1">
          {conflicts.map((row) => (
            <div key={row.name} className="flex flex-wrap items-center gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs ring-1 ring-amber-200">
              <span className="text-slate-500">{LABELS[row.name] ?? row.name} :</span>
              <span className="font-medium text-slate-900">{row.value}</span>
              <span className="text-slate-400">(saisi : {row.current})</span>
              <button
                type="button"
                onClick={() => {
                  const form = root.current?.closest("form")
                  const field = form ? fieldOf(form, row.name) : null
                  if (field) setField(field, row.value)
                  setConflicts((current) => current.filter((item) => item.name !== row.name))
                }}
                className="ml-auto font-semibold text-violet-700"
              >
                Utiliser
              </button>
            </div>
          ))}
        </div>
      ) : null}
      {notes ? <p className="text-xs text-slate-500">{notes}</p> : null}
      {error ? <p className="text-xs font-medium text-rose-700">{error}</p> : null}
    </div>
  )
}
