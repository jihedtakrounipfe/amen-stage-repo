"use client"

import { useEffect, useState } from "react"
import { Bluetooth, BluetoothConnected, Loader2, Printer, X } from "lucide-react"
import { escposBytes, ticketLines, type TicketData } from "@/lib/ops/ticket"

/**
 * Imprimante ticket du vendeur (58 ou 80 mm), reliée au téléphone ou à la tablette :
 * - « bluetooth » : Bluetooth direct depuis Chrome sur Android (imprimantes BLE, les plus courantes) ;
 * - « rawbt » : application Android RawBT, pour les imprimantes en Bluetooth classique ;
 * - « system » : impression du navigateur (imprimante installée sur l'appareil).
 */
export type PrinterMode = "bluetooth" | "rawbt" | "system" | "none"
export type PrinterSettings = { mode: PrinterMode; width: 32 | 48; /** Réglé sur ce téléphone (sinon : pas d'impression automatique). */ configured?: boolean }

const KEY = "ops-ticket-printer"
const COMPANY_KEY = "ops-ticket-company"

// Services Bluetooth des imprimantes ticket les plus répandues (le premier canal d'écriture trouvé est utilisé).
const SERVICES = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000ae30-0000-1000-8000-00805f9b34fb",
  "0000fee7-0000-1000-8000-00805f9b34fb",
  "0000ffe0-0000-1000-8000-00805f9b34fb",
]

type Characteristic = {
  properties: { write: boolean; writeWithoutResponse: boolean }
  writeValueWithoutResponse?: (data: BufferSource) => Promise<void>
  writeValueWithResponse?: (data: BufferSource) => Promise<void>
  writeValue: (data: BufferSource) => Promise<void>
}
type Service = { getCharacteristics: () => Promise<Characteristic[]> }
type Server = { connected: boolean; connect: () => Promise<Server>; getPrimaryServices: () => Promise<Service[]> }
type Device = { name?: string; gatt?: Server; addEventListener: (type: string, listener: () => void) => void }
type BluetoothApi = {
  requestDevice: (options: { acceptAllDevices: boolean; optionalServices: string[] }) => Promise<Device>
  getDevices?: () => Promise<Device[]>
}

const bluetooth = () => (typeof navigator !== "undefined" ? (navigator as unknown as { bluetooth?: BluetoothApi }).bluetooth : undefined)

let device: Device | null = null
let channel: Characteristic | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

export function bluetoothSupported() {
  return Boolean(bluetooth())
}

export function readPrinterSettings(fallback: PrinterMode = "system"): PrinterSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null") as Partial<PrinterSettings> | null
    if (raw?.mode) return { mode: raw.mode, width: raw.width === 48 ? 48 : 32, configured: true }
  } catch {
    // réglage absent ou illisible
  }
  // Jamais réglé : on ne bascule pas seul vers RawBT (Play Store si l'application manque).
  return { mode: fallback, width: 32, configured: false }
}

export function savePrinterSettings(settings: PrinterSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // stockage indisponible : réglage valable pour la session
  }
}

/** Société gardée dans le téléphone : un ticket hors ligne porte quand même l'en-tête. */
export function rememberCompany(company: TicketData["company"]) {
  try {
    localStorage.setItem(COMPANY_KEY, JSON.stringify(company))
  } catch {
    // ignoré
  }
}
export function rememberedCompany(): TicketData["company"] {
  try {
    const raw = JSON.parse(localStorage.getItem(COMPANY_KEY) || "null") as TicketData["company"] | null
    if (raw?.name) return raw
  } catch {
    // ignoré
  }
  return { name: "Amen Global Assistance" }
}

async function openChannel(target: Device) {
  const server = target.gatt?.connected ? target.gatt : await target.gatt?.connect()
  if (!server) throw new Error("Connexion Bluetooth impossible")
  for (const service of await server.getPrimaryServices()) {
    for (const characteristic of await service.getCharacteristics()) {
      if (characteristic.properties.writeWithoutResponse || characteristic.properties.write) return characteristic
    }
  }
  throw new Error("Cette imprimante n'accepte pas l'impression Bluetooth directe : utilisez le mode RawBT")
}

/** Choix de l'imprimante (demande Android, une fois par session de l'application). */
export async function connectPrinter() {
  const api = bluetooth()
  if (!api) throw new Error("Bluetooth direct indisponible sur ce navigateur : utilisez Chrome sur Android, ou le mode RawBT")
  const chosen = await api.requestDevice({ acceptAllDevices: true, optionalServices: SERVICES })
  channel = await openChannel(chosen)
  device = chosen
  chosen.addEventListener("gattserverdisconnected", () => {
    channel = null
    notify()
  })
  notify()
  return chosen.name || "Imprimante"
}

export function printerName() {
  return device && channel ? device.name || "Imprimante" : null
}

async function ensureChannel() {
  if (channel && device?.gatt?.connected) return channel
  if (device) {
    channel = await openChannel(device)
    notify()
    return channel
  }
  // Imprimante déjà autorisée sur ce téléphone (Chrome récent) : reconnexion sans la redemander.
  const known = (await bluetooth()?.getDevices?.().catch(() => [])) ?? []
  for (const candidate of known) {
    try {
      channel = await openChannel(candidate)
      device = candidate
      notify()
      return channel
    } catch {
      // suivante
    }
  }
  throw new Error("Imprimante non connectée : touchez « Imprimante » puis choisissez-la")
}

async function sendBluetooth(bytes: Uint8Array) {
  const target = await ensureChannel()
  // Petits paquets : la plupart des imprimantes BLE n'acceptent pas plus de 180 octets à la fois.
  for (let start = 0; start < bytes.length; start += 180) {
    const chunk = bytes.slice(start, start + 180)
    if (target.properties.writeWithoutResponse && target.writeValueWithoutResponse) {
      await target.writeValueWithoutResponse(chunk)
      await new Promise((resolve) => setTimeout(resolve, 20))
    } else if (target.writeValueWithResponse) await target.writeValueWithResponse(chunk)
    else await target.writeValue(chunk)
  }
}

function sendRawbt(bytes: Uint8Array) {
  let binary = ""
  for (const byte of bytes) binary += String.fromCharCode(byte)
  window.location.href = `intent:base64,${btoa(binary)}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`
}

/**
 * Imprime le ticket selon le réglage du téléphone.
 * `systemUrl` : page d'impression du navigateur (mode « system », ou repli si le Bluetooth échoue).
 */
/** Coupe une attente trop longue (imprimante éteinte ou hors de portée). */
function withTimeout<T>(promise: Promise<T>, ms: number, message: string) {
  return Promise.race([promise, new Promise<never>((_, reject) => setTimeout(() => reject(new Error(message)), ms))])
}

export async function printTicket(data: TicketData, settings: PrinterSettings, systemUrl?: string | null) {
  if (settings.mode === "none") return
  if (settings.mode === "system") {
    if (!systemUrl) throw new Error("Impression du navigateur impossible hors ligne : choisissez l'imprimante Bluetooth")
    window.open(systemUrl, "_blank")
    return
  }
  const bytes = escposBytes(ticketLines(data, settings.width))
  if (settings.mode === "rawbt") {
    if (!/android/i.test(navigator.userAgent)) throw new Error("RawBT ne fonctionne que sur Android")
    sendRawbt(bytes)
  } else await withTimeout(sendBluetooth(bytes), 10_000, "Imprimante injoignable (éteinte ou trop loin)")
}

/**
 * Première vente sans imprimante réglée : on demande une seule fois comment imprimer.
 * Le choix est retenu sur ce téléphone ; les ventes suivantes s'impriment au même bouton « Valider ».
 */
export function PrintPrompt({ onChosen, onSkip }: { onChosen: (settings: PrinterSettings) => void; onSkip: () => void }) {
  const [width, setWidth] = useState<32 | 48>(32)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const android = typeof navigator !== "undefined" && /android/i.test(navigator.userAgent)
  const choose = async (mode: PrinterMode) => {
    setError(null)
    if (mode === "bluetooth") {
      setBusy(true)
      try {
        await connectPrinter()
      } catch (cause) {
        setBusy(false)
        setError(cause instanceof Error && cause.name !== "NotFoundError" ? cause.message : "Aucune imprimante choisie")
        return
      }
      setBusy(false)
    }
    const settings: PrinterSettings = { mode, width, configured: true }
    savePrinterSettings(settings)
    onChosen(settings)
  }
  const option = "flex w-full items-start gap-3 rounded-2xl p-3 text-left ring-1 ring-inset ring-slate-200 hover:bg-violet-50 hover:ring-violet-300 disabled:opacity-50"
  return (
    <div className="space-y-2 rounded-2xl bg-white p-3 ring-2 ring-violet-300">
      <p className="text-sm font-semibold text-slate-900">Imprimer ce ticket : comment ?</p>
      <p className="text-xs text-slate-500">Choisi une seule fois : ensuite, « Valider » enregistre et imprime d’un coup.</p>
      <div className="flex gap-2">
        {([32, 48] as const).map((value) => (
          <button key={value} type="button" onClick={() => setWidth(value)} className={`flex-1 rounded-xl py-1.5 text-xs font-semibold ring-1 ring-inset ${width === value ? "bg-violet-600 text-white ring-violet-600" : "text-slate-600 ring-slate-200"}`}>
            Papier {value === 32 ? "58" : "80"} mm
          </button>
        ))}
      </div>
      {bluetoothSupported() ? (
        <button type="button" disabled={busy} onClick={() => choose("bluetooth")} className={option}>
          {busy ? <Loader2 className="mt-0.5 h-5 w-5 animate-spin text-violet-600" /> : <Bluetooth className="mt-0.5 h-5 w-5 text-violet-600" />}
          <span>
            <span className="block text-sm font-semibold text-slate-900">Imprimante Bluetooth</span>
            <span className="block text-xs text-slate-500">Allumez-la, puis choisissez-la dans la liste</span>
          </span>
        </button>
      ) : null}
      {android ? (
        <button type="button" disabled={busy} onClick={() => choose("rawbt")} className={option}>
          <Printer className="mt-0.5 h-5 w-5 text-violet-600" />
          <span>
            <span className="block text-sm font-semibold text-slate-900">Application RawBT</span>
            <span className="block text-xs text-slate-500">Imprimante Bluetooth classique appairée dans RawBT</span>
          </span>
        </button>
      ) : null}
      <button type="button" disabled={busy} onClick={() => choose("system")} className={option}>
        <Printer className="mt-0.5 h-5 w-5 text-slate-500" />
        <span>
          <span className="block text-sm font-semibold text-slate-900">Impression du téléphone</span>
          <span className="block text-xs text-slate-500">Imprimante installée sur l’appareil</span>
        </span>
      </button>
      <div className="flex justify-between gap-2 pt-1">
        <button type="button" onClick={() => choose("none")} className="text-xs font-semibold text-slate-500">
          Je n’imprime jamais
        </button>
        <button type="button" onClick={onSkip} className="text-xs font-semibold text-slate-500">
          Pas cette fois
        </button>
      </div>
      {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</p> : null}
    </div>
  )
}

/** Bouton « Imprimante » : mode, largeur du papier, connexion et essai. */
export function PrinterButton({ fallback = "system" }: { fallback?: PrinterMode }) {
  const [settings, setSettings] = useState<PrinterSettings>({ mode: fallback, width: 32 })
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [, refresh] = useState(0)

  useEffect(() => {
    setSettings(readPrinterSettings(fallback))
    const listener = () => refresh((value) => value + 1)
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }, [fallback])

  const change = (next: Partial<PrinterSettings>) => {
    const merged = { ...settings, ...next }
    setSettings(merged)
    savePrinterSettings(merged)
  }
  const connected = printerName()

  const test = async () => {
    setBusy(true)
    setStatus(null)
    try {
      await printTicket(
        {
          company: rememberedCompany(),
          title: "ESSAI IMPRIMANTE",
          number: "-",
          date: new Date().toLocaleString("fr-FR"),
          lines: [{ label: "Article d'essai", qty: "1", unitHt: 1000, vatBp: 1900, totalHt: 1000, totalTtc: 1190 }],
          vat: [{ rateBp: 1900, base: 1000, vat: 190 }],
          ht: 1000,
          vatTotal: 190,
          timbre: 0,
          total: 1190,
          paid: 1190,
          payments: [],
          footer: `Papier ${settings.width === 48 ? "80" : "58"} mm`,
        },
        settings,
        null,
      )
      setStatus("Essai envoyé")
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Impression impossible")
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ring-1 ring-inset ${
          settings.mode === "system" ? "bg-white text-slate-700 ring-slate-200" : connected || settings.mode === "rawbt" ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-amber-50 text-amber-800 ring-amber-200"
        }`}
      >
        {connected ? <BluetoothConnected className="h-4 w-4" /> : settings.mode === "system" ? <Printer className="h-4 w-4" /> : <Bluetooth className="h-4 w-4" />}
        {connected ?? (settings.mode === "rawbt" ? "RawBT" : settings.mode === "system" ? "Imprimante" : "Connecter l’imprimante")}
      </button>
      {open ? (
        <div className="fixed inset-0 z-[85] flex items-end justify-center bg-slate-900/40 sm:items-center sm:p-4" onClick={() => setOpen(false)}>
          <div role="dialog" aria-label="Imprimante ticket" onClick={(event) => event.stopPropagation()} className="w-full max-w-md space-y-4 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Imprimante ticket</h2>
              <button type="button" onClick={() => setOpen(false)} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Fermer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2">
              {(
                [
                  ["bluetooth", "Bluetooth direct", "Chrome sur Android, imprimantes Bluetooth « BLE »"],
                  ["rawbt", "Application RawBT", "Imprimantes Bluetooth classiques : installez RawBT (Play Store) et appairez l’imprimante dedans"],
                  ["system", "Impression du navigateur", "Imprimante installée sur l’appareil (A4 ou ticket)"],
                ] as const
              ).map(([mode, label, hint]) => (
                <label key={mode} className={`flex cursor-pointer gap-3 rounded-2xl p-3 ring-1 ring-inset ${settings.mode === mode ? "bg-violet-50 ring-violet-300" : "ring-slate-200"}`}>
                  <input type="radio" checked={settings.mode === mode} onChange={() => change({ mode })} className="mt-1 accent-violet-600" />
                  <span>
                    <span className="block text-sm font-semibold text-slate-900">{label}</span>
                    <span className="block text-xs text-slate-500">{hint}</span>
                  </span>
                </label>
              ))}
            </div>
            {settings.mode !== "system" ? (
              <div className="flex gap-2">
                {([32, 48] as const).map((width) => (
                  <button
                    key={width}
                    type="button"
                    onClick={() => change({ width })}
                    className={`flex-1 rounded-xl py-2 text-sm font-semibold ring-1 ring-inset ${settings.width === width ? "bg-violet-600 text-white ring-violet-600" : "text-slate-700 ring-slate-200"}`}
                  >
                    Papier {width === 32 ? "58" : "80"} mm
                  </button>
                ))}
              </div>
            ) : null}
            {settings.mode === "bluetooth" ? (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true)
                  setStatus(null)
                  try {
                    setStatus(`Connectée : ${await connectPrinter()}`)
                  } catch (error) {
                    setStatus(error instanceof Error && error.name !== "NotFoundError" ? error.message : "Aucune imprimante choisie")
                  } finally {
                    setBusy(false)
                  }
                }}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-violet-600 text-sm font-bold text-white disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bluetooth className="h-4 w-4" />}
                {connected ? `Connectée : ${connected} — changer` : "Choisir l’imprimante"}
              </button>
            ) : null}
            {settings.mode !== "system" ? (
              <button type="button" disabled={busy} onClick={test} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-violet-700 ring-1 ring-inset ring-violet-200 disabled:opacity-60">
                <Printer className="h-4 w-4" /> Imprimer un essai
              </button>
            ) : null}
            {status ? <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">{status}</p> : null}
          </div>
        </div>
      ) : null}
    </>
  )
}

/** Réimprimer une vente depuis l'historique : imprimante du téléphone si réglée, sinon page d'impression. */
export function PrintSaleButton({ id, systemUrl }: { id: string; systemUrl: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const print = async () => {
    const settings = readPrinterSettings("bluetooth")
    if (!settings.configured || settings.mode === "system" || settings.mode === "none") {
      window.open(systemUrl, "_blank")
      return
    }
    setBusy(true)
    setError(null)
    try {
      const response = await fetch(`/api/ops/ticket/${id}`, { cache: "no-store" })
      const data = (await response.json()) as { ok: boolean; ticket?: TicketData; error?: string }
      if (!data.ok || !data.ticket) throw new Error(data.error || "Ticket indisponible")
      await printTicket(data.ticket, settings, systemUrl)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Impression impossible")
    } finally {
      setBusy(false)
    }
  }
  return (
    <span className="flex flex-col items-end">
      <button type="button" disabled={busy} onClick={print} className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 disabled:opacity-50">
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />} Imprimer
      </button>
      {error ? <span className="max-w-[10rem] text-right text-[11px] text-rose-600">{error}</span> : null}
    </span>
  )
}
