"use client"

import { useState } from "react"
import Image from "next/image"
import { Trash2, Upload } from "lucide-react"
import { useRouter } from "next/navigation"
import { deleteShopProductImage, uploadShopProductImage } from "@/app/actions/amen-shop-admin"

export function ShopProductImageManager({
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
      const res = await uploadShopProductImage(formData)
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
      await deleteShopProductImage(imageId)
      router.refresh()
    } catch {
      setError("Suppression impossible")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#020d1e]">Images produit</h2>
          <p className="text-xs text-slate-500">Upload WebP optimisé vers Vercel Blob.</p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#fd5300] px-3 py-2 text-sm font-medium text-white disabled:opacity-50">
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
          {images.map((image) => (
            <div key={image.id} className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
              <Image src={image.url} alt="" width={400} height={300} className="h-40 w-full object-contain p-3" />
              <button
                type="button"
                disabled={busy}
                onClick={() => onDelete(image.id)}
                className="absolute right-2 top-2 rounded bg-white/90 p-1.5 text-red-600 shadow"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-slate-200 p-6 text-sm text-slate-500">
          Aucune image Blob pour ce produit. Ajoutez des photos depuis l’admin (pas de lien externe).
        </p>
      )}
    </div>
  )
}
