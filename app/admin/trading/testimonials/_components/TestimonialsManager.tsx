"use client"

import { useMemo, useState, useTransition } from "react"
import { Eye, EyeOff, Pencil, Plus, Trash2, X } from "lucide-react"
import { useRouter } from "next/navigation"
import {
  createTestimonial,
  deleteTestimonial,
  setTestimonialActive,
  updateTestimonial,
  type TestimonialInput,
} from "@/app/actions/testimonial"
import { getLocalizedText } from "@/lib/i18n"

type TestimonialRow = {
  id: string
  author: unknown
  role: unknown
  text: unknown
  rating: number
  initials: string | null
  sortOrder: number
  isActive: boolean
}

type FormState = {
  authorFr: string
  authorEn: string
  authorAr: string
  roleFr: string
  roleEn: string
  roleAr: string
  textFr: string
  textEn: string
  textAr: string
  rating: number
  initials: string
  sortOrder: number
  isActive: boolean
}

const emptyForm = (): FormState => ({
  authorFr: "",
  authorEn: "",
  authorAr: "",
  roleFr: "",
  roleEn: "",
  roleAr: "",
  textFr: "",
  textEn: "",
  textAr: "",
  rating: 5,
  initials: "",
  sortOrder: 0,
  isActive: true,
})

function toForm(row: TestimonialRow): FormState {
  return {
    authorFr: getLocalizedText(row.author as any, "fr"),
    authorEn: getLocalizedText(row.author as any, "en"),
    authorAr: getLocalizedText(row.author as any, "ar"),
    roleFr: getLocalizedText(row.role as any, "fr"),
    roleEn: getLocalizedText(row.role as any, "en"),
    roleAr: getLocalizedText(row.role as any, "ar"),
    textFr: getLocalizedText(row.text as any, "fr"),
    textEn: getLocalizedText(row.text as any, "en"),
    textAr: getLocalizedText(row.text as any, "ar"),
    rating: row.rating,
    initials: row.initials || "",
    sortOrder: row.sortOrder,
    isActive: row.isActive,
  }
}

function toInput(form: FormState): TestimonialInput {
  return {
    authorFr: form.authorFr,
    authorEn: form.authorEn,
    authorAr: form.authorAr,
    roleFr: form.roleFr,
    roleEn: form.roleEn,
    roleAr: form.roleAr,
    textFr: form.textFr,
    textEn: form.textEn,
    textAr: form.textAr,
    rating: form.rating,
    initials: form.initials,
    sortOrder: form.sortOrder,
    isActive: form.isActive,
  }
}

export function TestimonialsManager({
  initialItems,
}: {
  initialItems: TestimonialRow[]
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [items, setItems] = useState(initialItems)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [error, setError] = useState<string | null>(null)

  const sorted = useMemo(
    () => [...items].sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id)),
    [items]
  )

  const openCreate = () => {
    setEditingId(null)
    setForm({
      ...emptyForm(),
      sortOrder: (items.reduce((max, i) => Math.max(max, i.sortOrder), 0) || 0) + 1,
    })
    setShowForm(true)
    setError(null)
  }

  const openEdit = (row: TestimonialRow) => {
    setEditingId(row.id)
    setForm(toForm(row))
    setShowForm(true)
    setError(null)
  }

  const closeForm = () => {
    setShowForm(false)
    setEditingId(null)
    setForm(emptyForm())
    setError(null)
  }

  const save = () => {
    setError(null)
    startTransition(async () => {
      const payload = toInput(form)
      const result = editingId
        ? await updateTestimonial(editingId, payload)
        : await createTestimonial(payload)

      if (!result.success) {
        setError(result.error || "Erreur")
        return
      }

      closeForm()
      router.refresh()
      if (result.data) {
        setItems((prev) => {
          const others = prev.filter((i) => i.id !== result.data!.id)
          return [...others, result.data as TestimonialRow]
        })
      }
    })
  }

  const toggleActive = (row: TestimonialRow) => {
    startTransition(async () => {
      const result = await setTestimonialActive(row.id, !row.isActive)
      if (!result.success) {
        alert(result.error || "Erreur")
        return
      }
      setItems((prev) =>
        prev.map((i) => (i.id === row.id ? { ...i, isActive: !i.isActive } : i))
      )
      router.refresh()
    })
  }

  const remove = (row: TestimonialRow) => {
    if (!confirm(`Supprimer le témoignage de « ${getLocalizedText(row.author as any, "fr")} » ?`)) {
      return
    }
    startTransition(async () => {
      const result = await deleteTestimonial(row.id)
      if (!result.success) {
        alert(result.error || "Erreur")
        return
      }
      setItems((prev) => prev.filter((i) => i.id !== row.id))
      if (editingId === row.id) closeForm()
      router.refresh()
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#3E4E6F] via-[#2E3A5F] to-[#5A6A8F] px-4 py-2 text-sm font-medium text-white shadow-lg"
        >
          <Plus className="h-4 w-4" />
          Ajouter un témoignage
        </button>
      </div>

      {showForm && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {editingId ? "Modifier le témoignage" : "Nouveau témoignage"}
            </h2>
            <button type="button" onClick={closeForm} className="p-2 text-slate-500 hover:text-slate-800">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Auteur (FR) *" value={form.authorFr} onChange={(v) => setForm({ ...form, authorFr: v })} />
            <Field label="Auteur (EN)" value={form.authorEn} onChange={(v) => setForm({ ...form, authorEn: v })} />
            <Field label="Auteur (AR)" value={form.authorAr} onChange={(v) => setForm({ ...form, authorAr: v })} />
            <Field label="Initiales" value={form.initials} onChange={(v) => setForm({ ...form, initials: v })} placeholder="MB" />
            <Field label="Rôle (FR)" value={form.roleFr} onChange={(v) => setForm({ ...form, roleFr: v })} />
            <Field label="Rôle (EN)" value={form.roleEn} onChange={(v) => setForm({ ...form, roleEn: v })} />
            <Field label="Rôle (AR)" value={form.roleAr} onChange={(v) => setForm({ ...form, roleAr: v })} />
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">Note</label>
              <select
                value={form.rating}
                onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-700"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {"★".repeat(n)} ({n})
                  </option>
                ))}
              </select>
            </div>
            <Field
              label="Ordre d’affichage"
              value={String(form.sortOrder)}
              onChange={(v) => setForm({ ...form, sortOrder: Number(v) || 0 })}
              type="number"
            />
            <label className="flex items-center gap-2 pt-8 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300"
              />
              Visible sur le site
            </label>
          </div>

          <div className="mt-4 grid gap-4">
            <TextArea label="Texte (FR) *" value={form.textFr} onChange={(v) => setForm({ ...form, textFr: v })} />
            <TextArea label="Texte (EN)" value={form.textEn} onChange={(v) => setForm({ ...form, textEn: v })} />
            <TextArea label="Texte (AR)" value={form.textAr} onChange={(v) => setForm({ ...form, textAr: v })} />
          </div>

          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm dark:border-slate-600"
            >
              Annuler
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={save}
              className="rounded-lg bg-[#3E4E6F] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {pending ? "Enregistrement..." : "Enregistrer"}
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-600 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300">
              <th className="px-4 py-3">Ordre</th>
              <th className="px-4 py-3">Auteur</th>
              <th className="px-4 py-3">Extrait</th>
              <th className="px-4 py-3">Statut</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
            {sorted.map((row) => {
              const author = getLocalizedText(row.author as any, "fr")
              const excerpt = getLocalizedText(row.text as any, "fr")
              return (
                <tr key={row.id} className={!row.isActive ? "bg-slate-50/80 opacity-70 dark:bg-slate-900/30" : ""}>
                  <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-300">{row.sortOrder}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{author}</div>
                    <div className="text-xs text-slate-500">
                      {getLocalizedText(row.role as any, "fr") || "—"} · {row.initials || "—"}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
                    <span className="line-clamp-2 max-w-md">{excerpt}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-md border px-2 py-1 text-xs font-semibold ${
                        row.isActive
                          ? "border-green-200 bg-green-100 text-green-700 dark:border-green-800 dark:bg-green-900/30 dark:text-green-300"
                          : "border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-200"
                      }`}
                    >
                      {row.isActive ? "Affiché" : "En attente / Masqué"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => toggleActive(row)}
                        className="p-2 text-slate-600 hover:text-amber-600 disabled:opacity-50 dark:text-slate-400"
                        title={row.isActive ? "Masquer du site" : "Valider / afficher sur le site"}
                      >
                        {row.isActive ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(row)}
                        className="p-2 text-slate-600 hover:text-[#3E4E6F] dark:text-slate-400"
                        title="Modifier"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => remove(row)}
                        className="p-2 text-slate-600 hover:text-red-600 disabled:opacity-50 dark:text-slate-400"
                        title="Supprimer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {sorted.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">
                  Aucun témoignage. Ajoutez-en un ou rechargez pour importer les défauts.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  type?: string
}) {
  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">{label}</label>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#3E4E6F] dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
      />
    </div>
  )
}

function TextArea({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300">{label}</label>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#3E4E6F] dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
      />
    </div>
  )
}
