import { redirect } from "next/navigation"
import { TritonisShopAuthScreen } from "@/components/tritonis-shop/auth-screen"
import { getCustomerSession } from "@/lib/tritonis-shop-customer"
import { safeTritonisShopNextPath, tritonisShopPath } from "@/lib/tritonis-shop-path"

export const dynamic = "force-dynamic"

export default async function TritonisShopLoginPage({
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
  const registerWithNext = `${registerHref}?next=${encodeURIComponent(nextHref)}`
  const fromCheckout = nextHref.includes("/checkout") || nextHref === "/checkout"

  return (
    <main className="ts-auth-main">
      <TritonisShopAuthScreen
        mode="login"
        nextHref={nextHref}
        loginHref={`${loginHref}?next=${encodeURIComponent(nextHref)}`}
        registerHref={registerWithNext}
        fromCheckout={fromCheckout}
      />
    </main>
  )
}
