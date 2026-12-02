import Link from "next/link"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/prisma"
import { TritonisShopAccountNav } from "@/components/tritonis-shop/account-nav"
import { TritonisShopProductCard } from "@/components/tritonis-shop/product-card"
import { getShopCustomer } from "@/lib/tritonis-shop-customer"
import { tritonisShopPath } from "@/lib/tritonis-shop-path"
import { cookies } from "next/headers"

export const dynamic = "force-dynamic"

export default async function TritonisShopWishlistPage() {
  const customer = await getShopCustomer()
  const loginHref = await tritonisShopPath("/tritonis-shop/compte/connexion")
  const wishlistHref = await tritonisShopPath("/tritonis-shop/compte/favoris")
  if (!customer) redirect(`${loginHref}?next=${encodeURIComponent(wishlistHref)}`)

  const locale = (await cookies()).get("NEXT_LOCALE")?.value || "fr"
  const rows = await prisma.tritonisShopWishlistItem.findMany({
    where: { customerId: customer.id },
    include: { product: { include: { category: { select: { slug: true, name: true } } } } },
    orderBy: { createdAt: "desc" },
  })
  const hrefs = Object.fromEntries(
    await Promise.all(
      rows.map(async (row) => [row.product.id, await tritonisShopPath(`/tritonis-shop/produits/${row.product.id}`)]),
    ),
  )

  return (
    <main className="ts-section">
      <div className="ts-container">
        <p className="ts-eyebrow">Espace client</p>
        <h1 className="ts-heading-sm mt-2">Favoris</h1>
        <div className="mt-6">
          <TritonisShopAccountNav
            accountHref={await tritonisShopPath("/tritonis-shop/compte")}
            ordersHref={await tritonisShopPath("/tritonis-shop/compte/commandes")}
            addressesHref={await tritonisShopPath("/tritonis-shop/compte/adresses")}
            wishlistHref={wishlistHref}
            active="wishlist"
          />
        </div>
        {rows.length ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {rows.map((row) => (
              <TritonisShopProductCard key={row.id} product={row.product} locale={locale} href={hrefs[row.product.id]} />
            ))}
          </div>
        ) : (
          <p className="mt-8 text-sm text-[var(--ts-muted)]">
            Aucun favori.{" "}
            <Link href={await tritonisShopPath("/tritonis-shop/produits")} className="font-semibold text-[var(--ts-brand)]">
              Parcourir la boutique
            </Link>
          </p>
        )}
      </div>
    </main>
  )
}
