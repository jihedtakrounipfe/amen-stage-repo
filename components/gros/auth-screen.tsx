import Link from "next/link"
import { ClipboardList, Package, ShoppingBag } from "lucide-react"
import { GrosAuthForm } from "./auth-form"
import { GrosLogo } from "./logo"

export function GrosAuthScreen({
  mode,
  nextHref,
  loginHref,
  registerHref,
}: {
  mode: "login" | "register"
  nextHref: string
  loginHref: string
  registerHref: string
}) {
  const isLogin = mode === "login"

  return (
    <div className="shop-auth-screen">
      <aside className="shop-auth-brand">
        <GrosLogo size="large" tone="dark" variant="full" className="shop-auth-logo" />
        <p className="shop-auth-kicker">Espace client</p>
        <h2>Un compte pour commander plus vite.</h2>
        <p className="shop-auth-lead">
          Enregistrez vos infos, suivez vos demandes et validez vos paniers détail en quelques clics.
        </p>
        <ul className="shop-auth-points">
          <li>
            <ShoppingBag className="h-4 w-4" />
            Panier détail conservé sur cet appareil
          </li>
          <li>
            <ClipboardList className="h-4 w-4" />
            Infos préremplies pour devis et commandes
          </li>
          <li>
            <Package className="h-4 w-4" />
            Accès rapide à votre espace Amen Shop
          </li>
        </ul>
      </aside>

      <div className="shop-auth-panel">
        <div className="shop-auth-card">
          <div className="shop-auth-tabs" role="tablist">
            <Link href={loginHref} className={isLogin ? "is-on" : ""} role="tab" aria-selected={isLogin}>
              Connexion
            </Link>
            <Link
              href={registerHref}
              className={!isLogin ? "is-on" : ""}
              role="tab"
              aria-selected={!isLogin}
            >
              Inscription
            </Link>
          </div>

          <h1>{isLogin ? "Bon retour" : "Créer un compte"}</h1>
          <p className="shop-auth-sub">
            {isLogin
              ? "Entrez votre e-mail et votre mot de passe pour continuer."
              : "Quelques informations pour accélérer vos prochaines commandes."}
          </p>

          <GrosAuthForm mode={mode} nextHref={nextHref} />
        </div>
      </div>
    </div>
  )
}
