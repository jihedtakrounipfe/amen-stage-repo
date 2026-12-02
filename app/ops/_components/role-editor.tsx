"use client"

import { useMemo, useState, useTransition } from "react"
import { OPS_PERMISSIONS } from "@/lib/ops/permission-catalog"

const GROUPS = [...new Set(OPS_PERMISSIONS.map((item) => item.group))]

export function RolePermissionEditor({
  roleId,
  roleName,
  roleDescription,
  userCount,
  selectedKeys,
  action,
  renameAction,
  deleteAction,
}: {
  roleId: string
  roleName: string
  roleDescription?: string
  userCount: number
  selectedKeys: string[]
  action: (formData: FormData) => Promise<{ ok: boolean; error?: string }>
  renameAction: (formData: FormData) => Promise<{ ok: boolean; error?: string }>
  deleteAction: (formData: FormData) => Promise<{ ok: boolean; error?: string }>
}) {
  const [checked, setChecked] = useState(() => new Set(selectedKeys))
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const count = checked.size
  const byGroup = useMemo(
    () =>
      GROUPS.map((group) => ({
        group,
        items: OPS_PERMISSIONS.filter((item) => item.group === group),
      })),
    [],
  )

  function toggleAll(on: boolean) {
    setChecked(on ? new Set(OPS_PERMISSIONS.map((item) => item.key)) : new Set())
  }

  const [open, setOpen] = useState(false)
  const small = "inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-semibold text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"

  return (
    <article className="rounded-2xl bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/[0.06]">
      <button type="button" onClick={() => setOpen((value) => !value)} className="flex w-full items-center gap-4 p-5 text-left" aria-expanded={open}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-sm font-bold text-violet-700">
          {count}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-slate-900">{roleName}</span>
          <span className="block truncate text-sm text-slate-500">
            {roleDescription || "Profil personnalisé"} · {userCount} utilisateur(s) · {count}/{OPS_PERMISSIONS.length} droits
          </span>
        </span>
        <svg className={`h-5 w-5 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} viewBox="0 0 20 20" fill="currentColor" aria-hidden>
          <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.06l3.71-3.83a.75.75 0 111.08 1.04l-4.25 4.39a.75.75 0 01-1.08 0L5.21 8.27a.75.75 0 01.02-1.06z" clipRule="evenodd" />
        </svg>
      </button>

      {open ? (
        <div className="border-t border-slate-100 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <form
              className="flex flex-1 gap-2 sm:max-w-md"
              action={(formData) => {
                startTransition(async () => {
                  const result = await renameAction(formData)
                  setMessage(result.ok ? "Nom enregistré." : result.error || "Erreur")
                })
              }}
            >
              <input type="hidden" name="roleId" value={roleId} />
              <input
                name="name"
                defaultValue={roleName}
                aria-label="Nom du profil"
                className="block min-h-9 flex-1 rounded-lg border-0 px-3 text-sm ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500"
              />
              <button type="submit" className={small}>
                Renommer
              </button>
            </form>
            <div className="flex gap-2">
              <button type="button" onClick={() => toggleAll(true)} className={small}>
                Tout cocher
              </button>
              <button type="button" onClick={() => toggleAll(false)} className={small}>
                Tout décocher
              </button>
            </div>
          </div>

          <form
            className="mt-2"
            action={(formData) => {
              startTransition(async () => {
                const result = await action(formData)
                setMessage(result.ok ? "Droits enregistrés." : result.error || "Erreur")
              })
            }}
          >
            <input type="hidden" name="roleId" value={roleId} />
            {byGroup.map(({ group, items }) => (
              <div key={group} className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">{group}</p>
                <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                  {items.map((permission) => (
                    <li key={permission.key}>
                      <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-xl p-3 text-sm ring-1 ring-inset ring-slate-200 transition hover:bg-slate-50 has-[:checked]:bg-violet-50 has-[:checked]:ring-violet-300">
                        <input
                          type="checkbox"
                          name="permission"
                          value={permission.key}
                          checked={checked.has(permission.key)}
                          onChange={(event) => {
                            const next = new Set(checked)
                            if (event.target.checked) next.add(permission.key)
                            else next.delete(permission.key)
                            setChecked(next)
                          }}
                          className="mt-0.5 h-4 w-4 accent-violet-600"
                        />
                        <span>
                          <span className="block font-medium text-slate-900">{permission.label}</span>
                          <span className="block text-xs leading-5 text-slate-500">{permission.description}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={pending}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-violet-600 px-5 text-sm font-semibold text-white shadow-sm shadow-violet-600/20 hover:bg-violet-700 disabled:opacity-60"
              >
                {pending ? <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-r-transparent" /> : null}
                Enregistrer les droits
              </button>
              {message ? <p className="text-sm font-medium text-emerald-700">{message}</p> : null}
            </div>
          </form>

          <form
            className="mt-6 border-t border-slate-100 pt-4"
            action={(formData) => {
              if (!window.confirm("Supprimer ce profil ? Les utilisateurs perdent ce rôle.")) return
              startTransition(async () => {
                const result = await deleteAction(formData)
                setMessage(result.ok ? "Profil supprimé." : result.error || "Erreur")
              })
            }}
          >
            <input type="hidden" name="roleId" value={roleId} />
            <button type="submit" className="inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-semibold text-rose-600 ring-1 ring-inset ring-rose-200 hover:bg-rose-50">
              Supprimer le profil
            </button>
          </form>
        </div>
      ) : null}
    </article>
  )
}
