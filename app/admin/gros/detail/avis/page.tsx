import { listAdminShopReviews } from "@/app/actions/amen-shop-admin"
import { ShopReviewActions } from "../../_components/ShopReviewActions"

export const dynamic = "force-dynamic"

export default async function AdminShopReviewsPage() {
  const reviews = await listAdminShopReviews()

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">Vente au détail</p>
        <h1 className="mt-2 text-3xl text-[#020d1e]">Avis clients</h1>
        <p className="mt-2 text-sm text-slate-500">Modération des avis sur les fiches produits détail.</p>
      </div>

      <div className="divide-y overflow-hidden rounded-xl border border-slate-200 bg-white">
        {reviews.map((review) => (
          <div key={review.id} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium text-[#020d1e]">{review.author}</p>
                <span className="text-xs text-amber-600">{"★".repeat(review.rating)}</span>
                <span
                  className={
                    review.isActive
                      ? "rounded bg-emerald-50 px-2 py-0.5 text-[10px] text-emerald-700"
                      : "rounded bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500"
                  }
                >
                  {review.isActive ? "Visible" : "Masqué"}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Produit : {review.productId} · {review.createdAt.toLocaleString("fr-FR")}
              </p>
              <p className="mt-2 text-sm text-slate-600">{review.text}</p>
            </div>
            <ShopReviewActions id={review.id} isActive={review.isActive} />
          </div>
        ))}
        {!reviews.length ? <p className="p-8 text-sm text-slate-500">Aucun avis pour le moment.</p> : null}
      </div>
    </div>
  )
}
