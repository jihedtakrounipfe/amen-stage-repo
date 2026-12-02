import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { GrosAuthScreen } from "@/components/gros/auth-screen"
import { getAmenShopCustomerSession } from "@/lib/amen-shop-customer"
import { grosPath, safeGrosNextPath } from "@/lib/gros-path"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Inscription",
  robots: { index: false, follow: false },
}

export default async function GrosRegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const session = await getAmenShopCustomerSession()
  const accountHref = await grosPath("/gros/compte")
  const { next } = await searchParams
  const nextHref = safeGrosNextPath(next, accountHref)
  if (session) redirect(nextHref)

  const loginHref = await grosPath("/gros/compte/connexion")
  const registerHref = await grosPath("/gros/compte/inscription")

  return (
    <main className="shop-auth-main">
      <GrosAuthScreen
        mode="register"
        nextHref={nextHref}
        loginHref={`${loginHref}?next=${encodeURIComponent(nextHref)}`}
        registerHref={`${registerHref}?next=${encodeURIComponent(nextHref)}`}
      />
    </main>
  )
}
