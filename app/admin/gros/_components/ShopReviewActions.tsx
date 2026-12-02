"use client"

import { useRouter } from "next/navigation"
import { deleteShopReview, setShopReviewActive } from "@/app/actions/amen-shop-admin"

export function ShopReviewActions({ id, isActive }: { id: string; isActive: boolean }) {
  const router = useRouter()

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        className="rounded border border-slate-200 px-2.5 py-1 text-xs"
        onClick={async () => {
          await setShopReviewActive(id, !isActive)
          router.refresh()
        }}
      >
        {isActive ? "Masquer" : "Publier"}
      </button>
      <button
        type="button"
        className="rounded border border-red-200 px-2.5 py-1 text-xs text-red-600"
        onClick={async () => {
          if (!confirm("Supprimer cet avis ?")) return
          await deleteShopReview(id)
          router.refresh()
        }}
      >
        Supprimer
      </button>
    </div>
  )
}
