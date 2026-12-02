import { redirect } from "next/navigation"
import { TritonisShopAuthScreen } from "@/components/tritonis-shop/auth-screen"
import { getCustomerSession } from "@/lib/tritonis-shop-customer"
import { safeTritonisShopNextPath, tritonisShopPath } from "@/lib/tritonis-shop-path"

export const dynamic = "force-dynamic"

export default async function TritonisShopRegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const session = await getCustomerSession()
  const accountHref = await tritonisShopPath("/tritonis-shop/compte")
  const { next } = await searchParams
  const nextHref = safeTritonisShopNextPath(next, accountHref)
  if (session) redirect(nextHref)

  const loginHref = await tritonisShopPath("/tritonis-shop/compte/connexion")
  const registerHref = await tritonisShopPath("/tritonis-shop/compte/inscription")

  return (
    <main className="ts-auth-main">
      <TritonisShopAuthScreen
        mode="register"
        nextHref={nextHref}
        loginHref={`${loginHref}?next=${encodeURIComponent(nextHref)}`}
        registerHref={`${registerHref}?next=${encodeURIComponent(nextHref)}`}
        fromCheckout={nextHref.includes("/checkout") || nextHref === "/checkout"}
      />
    </main>
  )
}
