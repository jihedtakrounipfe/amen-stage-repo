"use client"

import { useState } from "react"
import { CONTRACT_TYPES } from "@/lib/ops/contracts"

type Row = {
  contract: string
  baseMillimes: number
  familyShares: number
  leaveBalanceDays: number
  hireDate: Date | null
  contractEnd?: Date | null
  extraKind?: string | null
  missionLabel?: string | null
  replacesEmployeeId?: string | null
  dailyMillimes?: number
}

const field =
  "block min-h-11 w-full rounded-xl border-0 bg-white px-3 text-[15px] text-slate-900 ring-1 ring-inset ring-slate-200 outline-none focus:ring-2 focus:ring-violet-500"

function Box({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[13px] font-medium text-slate-700">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-slate-400">{hint}</span> : null}
    </label>
  )
}

const day = (date: Date | null | undefined) => (date ? new Date(date).toISOString().slice(0, 10) : "")

/** Type de contrat et champs qui en dépendent (salaire, mission, remplacement, dates). */
export function ContractFields({ row, employees }: { row?: Row; employees: Array<{ id: string; name: string }> }) {
  const [contract, setContract] = useState(row?.contract || "CDI")
  const info = CONTRACT_TYPES.find((item) => item.value === contract)
  const extra = contract === "EXTRA"
  const manager = contract === "GERANT"
  const salaried = !extra && !manager

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <span className="text-[13px] font-medium text-slate-700">Type de contrat</span>
        <input type="hidden" name="contract" value={contract} />
        <div className="flex flex-wrap gap-1.5">
          {CONTRACT_TYPES.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setContract(item.value)}
              className={`min-h-9 rounded-full px-3 text-sm font-medium transition ${
                contract === item.value ? "bg-violet-600 text-white shadow-sm" : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:ring-violet-300"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        {info ? <p className="text-xs text-slate-500">{info.hint}</p> : null}
      </div>

      {extra ? (
        <div className="grid gap-4 rounded-2xl bg-violet-50/60 p-4 sm:grid-cols-2">
          <Box label="Pourquoi cet extra ?">
            <select name="extraKind" defaultValue={row?.extraKind || "MISSION"} className={field}>
              <option value="MISSION">Mission ciblée</option>
              <option value="REMPLACEMENT">Remplacement</option>
            </select>
          </Box>
          <Box label="Remplace (si remplacement)">
            <select name="replacesEmployeeId" defaultValue={row?.replacesEmployeeId || ""} className={field}>
              <option value="">—</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.name}
                </option>
              ))}
            </select>
          </Box>
          <div className="sm:col-span-2">
            <Box label="Mission" hint="Ex. : renfort tournée Tozeur pendant l’Aïd, inventaire du dépôt…">
              <input name="missionLabel" defaultValue={row?.missionLabel || ""} className={field} />
            </Box>
          </div>
          <Box label="Début">
            <input name="hireDate" type="date" defaultValue={day(row?.hireDate) || day(new Date())} className={field} />
          </Box>
          <Box label="Fin prévue">
            <input name="contractEnd" type="date" defaultValue={day(row?.contractEnd)} className={field} />
          </Box>
          <Box label="Tarif par jour (TND)">
            <input
              name="daily"
              inputMode="decimal"
              defaultValue={row?.dailyMillimes ? (row.dailyMillimes / 1000).toFixed(3) : ""}
              className={field}
            />
          </Box>
          <input type="hidden" name="base" value="0" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Box label={manager ? "Rémunération mensuelle (facultatif)" : "Salaire de base (TND)"} hint={manager ? "Sert seulement au calcul de la marge nette." : undefined}>
            <input
              name="base"
              required={!manager}
              inputMode="decimal"
              defaultValue={row ? (row.baseMillimes / 1000).toFixed(3) : manager ? "0" : ""}
              className={field}
            />
          </Box>
          <Box label={manager ? "Depuis le" : "Date d’embauche"}>
            <input name="hireDate" type="date" defaultValue={day(row?.hireDate)} className={field} />
          </Box>
          {contract === "CDD" ? (
            <Box label="Fin du CDD">
              <input name="contractEnd" type="date" defaultValue={day(row?.contractEnd)} className={field} />
            </Box>
          ) : null}
          {salaried ? (
            <>
              <Box label="Parts familiales">
                <input name="familyShares" type="number" defaultValue={row?.familyShares ?? 0} className={field} />
              </Box>
              <Box label="Solde de congés (jours)">
                <input name="leaveBalanceDays" type="number" defaultValue={row?.leaveBalanceDays ?? 0} className={field} />
              </Box>
            </>
          ) : null}
        </div>
      )}
    </div>
  )
}
