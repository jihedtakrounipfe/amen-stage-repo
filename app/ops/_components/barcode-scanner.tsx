"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Keyboard, X } from "lucide-react"

type Detector = { detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue: string }>> }
type DetectorClass = new (options: { formats: string[] }) => Detector

/** Lecture de code-barres possible sur ce navigateur (Chrome Android : oui ; Safari iPhone : non). */
export function scannerSupported() {
  return typeof window !== "undefined" && Boolean((window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector) && Boolean(navigator.mediaDevices?.getUserMedia)
}

/**
 * Lecteur de code-barres plein écran : l'image de la caméra est affichée (le vendeur vise),
 * le code est lu tout seul, un bip / une vibration confirme. « Annuler » ou un code tapé à la main ferment.
 */
export function BarcodeScanner({ onResult, onClose }: { onResult: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [typed, setTyped] = useState("")
  const [mounted, setMounted] = useState(false)
  // La caméra ne redémarre pas si l'écran parent se redessine.
  const resultRef = useRef(onResult)
  resultRef.current = onResult

  useEffect(() => {
    setMounted(true)
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = ""
    }
  }, [])

  useEffect(() => {
    let stream: MediaStream | null = null
    let stopped = false
    const Ctor = (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector
    ;(async () => {
      if (!Ctor || !navigator.mediaDevices?.getUserMedia) {
        setError("La lecture par caméra n’est pas disponible sur ce téléphone (Chrome sur Android la permet). Tapez le code ci-dessous.")
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
        if (stopped) return
        const element = video.current
        if (!element) return
        element.srcObject = stream
        await element.play()
        const detector = new Ctor({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "itf", "qr_code"] })
        while (!stopped) {
          try {
            const codes = await detector.detect(element)
            const code = codes[0]?.rawValue
            if (code) {
              try {
                navigator.vibrate?.(80)
              } catch {
                // pas de vibreur
              }
              resultRef.current(code)
              return
            }
          } catch {
            // image pas encore prête : on réessaie
          }
          await new Promise((resolve) => setTimeout(resolve, 200))
        }
      } catch {
        setError("Caméra refusée ou occupée : autorisez la caméra pour ce site, ou tapez le code ci-dessous.")
      }
    })()
    return () => {
      stopped = true
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  if (!mounted) return null
  return createPortal(
    <div className="fixed inset-0 z-[100] flex flex-col bg-black" role="dialog" aria-label="Lire un code-barres">
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <video ref={video} playsInline muted className="absolute inset-0 h-full w-full object-cover" />
        {/* Cadre de visée */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="relative h-40 w-[80%] max-w-sm rounded-2xl ring-[3px] ring-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
            <span className="absolute inset-x-4 top-1/2 h-0.5 -translate-y-1/2 animate-pulse bg-rose-500" />
          </div>
        </div>
        <p className="absolute inset-x-0 top-[max(1rem,env(safe-area-inset-top))] px-6 text-center text-sm font-semibold text-white drop-shadow">
          Visez le code-barres dans le cadre
        </p>
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] rounded-full bg-black/50 p-2.5 text-white"
          aria-label="Fermer la caméra"
        >
          <X className="h-6 w-6" />
        </button>
        {error ? <p className="absolute inset-x-4 bottom-4 rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white">{error}</p> : null}
      </div>
      <form
        className="flex gap-2 bg-slate-900 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        onSubmit={(event) => {
          event.preventDefault()
          if (typed.trim()) onResult(typed.trim())
        }}
      >
        <label className="relative flex-1">
          <Keyboard className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            inputMode="numeric"
            placeholder="Ou tapez le code"
            className="h-12 w-full rounded-xl border-0 bg-slate-800 pl-9 pr-3 text-base text-white placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-violet-500"
          />
        </label>
        <button type="submit" className="rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white">
          Ajouter
        </button>
        <button type="button" onClick={onClose} className="rounded-xl bg-slate-700 px-4 text-sm font-semibold text-white">
          Annuler
        </button>
      </form>
    </div>,
    document.body,
  )
}
