"use client"

import { useState } from "react"
import Image from "next/image"
import { Trash2, Upload } from "lucide-react"
import { useRouter } from "next/navigation"
import {
  deleteTritonisShopProductImage,
  uploadTritonisShopProductImage,
} from "@/app/actions/tritonis-shop-admin"

export function TritonisShopProductImageManager({
  productId,
  images,
}: {
  productId: string
  images: { id: string; url: string; sortOrder: number }[]
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onUpload(file: File | null) {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      const formData = new FormData()
      formData.set("productId", productId)
      formData.set("file", file)
      const res = await uploadTritonisShopProductImage(formData)
      if (!res.ok) {
        setError(res.error || "Upload impossible")
        return
      }
      router.refresh()
    } catch {
      setError("Upload impossible")
    } finally {
      setBusy(false)
    }
  }

  async function onDelete(imageId: string) {
    if (!confirm("Supprimer cette image ?")) return
    setBusy(true)
    setError(null)
    try {
      const res = await deleteTritonisShopProductImage(imageId)
      if (!res.ok) {
        setError(res.error || "Suppression impossible")
        return
      }
      router.refresh()
    } catch {
      setError("Suppression impossible")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Images produit</h2>
          <p className="text-xs text-slate-500">
            Plusieurs photos — WebP optimisé vers Vercel Blob (pas de lien externe).
          </p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#f05a28] px-3 py-2 text-sm font-medium text-white disabled:opacity-50">
          <Upload className="h-4 w-4" />
          {busy ? "Traitement…" : "Ajouter une image"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            disabled={busy}
            onChange={(e) => onUpload(e.target.files?.[0] ?? null)}
          />
        </label>
      </div>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      {images.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((image, index) => (
            <div
              key={image.id}
              className="relative overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
            >
              <Image src={image.url} alt="" width={400} height={300} className="h-40 w-full object-contain p-3" />
              {index === 0 ? (
                <span className="absolute left-2 top-2 rounded bg-[#f05a28] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                  Principale
                </span>
              ) : null}
              <button
                type="button"
                disabled={busy}
                onClick={() => onDelete(image.id)}
                className="absolute right-2 top-2 rounded bg-white/90 p-1.5 text-red-600 shadow dark:bg-slate-800"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-slate-300 p-6 text-sm text-slate-500 dark:border-slate-600">
          Aucune image — ajoutez une ou plusieurs photos depuis l’admin.
        </p>
      )}
    </div>
  )
}
