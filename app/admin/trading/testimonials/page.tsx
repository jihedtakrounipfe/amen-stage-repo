import { BusinessUnit } from "@prisma/client"
import { requirePermission } from "@/lib/rbac"
import {
  ensureDefaultTestimonials,
  listTestimonials,
} from "@/app/actions/testimonial"
import { TestimonialsManager } from "./_components/TestimonialsManager"

export const dynamic = "force-dynamic"

export default async function TradingTestimonialsAdminPage() {
  await requirePermission("trading:cms:read")
  await ensureDefaultTestimonials()
  const items = await listTestimonials(BusinessUnit.TRADING)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="bg-gradient-to-r from-slate-800 via-[#3E4E6F] to-slate-800 bg-clip-text text-3xl font-bold text-transparent dark:from-slate-100 dark:via-[#5A6A8F] dark:to-slate-100">
          Témoignages
        </h1>
        <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-300">
          Affichez, masquez, modifiez ou supprimez les témoignages de la page d’accueil Trading.
        </p>
      </div>

      <TestimonialsManager
        initialItems={items.map((item) => ({
          id: item.id,
          author: item.author,
          role: item.role,
          text: item.text,
          rating: item.rating,
          initials: item.initials,
          sortOrder: item.sortOrder,
          isActive: item.isActive,
        }))}
      />
    </div>
  )
}
