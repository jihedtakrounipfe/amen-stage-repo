/** Petits outils du téléphone vendeur (navigateur uniquement). */
import { useEffect, useState } from "react"

export type Position = { lat: number; lng: number; accuracy: number }

/** Position GPS du téléphone. Le GPS marche sans réseau ; renvoie null si refusé ou trop long. */
export function getPosition(timeoutMs = 9000): Promise<Position | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(null)
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: Math.round(pos.coords.accuracy) }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30_000 },
    )
  })
}

/** Identifiant créé sur le téléphone (le serveur le reprend tel quel). */
export function newId(prefix = "c") {
  const bytes = new Uint8Array(12)
  crypto.getRandomValues(bytes)
  return prefix + Date.now().toString(36) + Array.from(bytes, (byte) => (byte % 36).toString(36)).join("")
}

/**
 * Réduit une photo avant de la garder (≈ 200–400 Ko au lieu de 3–8 Mo) :
 * plus rapide à envoyer avec une petite connexion et lisible pour l'administration.
 */
export async function compressImage(file: File, maxSide = 1600, quality = 0.72): Promise<Blob> {
  if (!file.type.startsWith("image/")) return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    const width = Math.round(bitmap.width * scale)
    const height = Math.round(bitmap.height * scale)
    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext("2d")
    if (!context) return file
    context.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality))
    return blob && blob.size < file.size ? blob : file
  } catch {
    return file
  }
}

export function tnd(millimes: number, digits = 0) {
  const value = millimes / 1000
  return `${value.toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits })} TND`
}

/**
 * Position du téléphone suivie en continu (GPS, marche sans réseau) : null tant qu'elle n'est pas connue
 * ou si le vendeur la refuse. `active` à false : aucune demande de position.
 */
export function usePosition(active = true): Position | null {
  const [position, setPosition] = useState<Position | null>(null)
  useEffect(() => {
    if (!active || typeof navigator === "undefined" || !navigator.geolocation) return
    const id = navigator.geolocation.watchPosition(
      (pos) => setPosition({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: Math.round(pos.coords.accuracy) }),
      () => undefined,
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [active])
  return position
}
