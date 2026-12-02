import Link from "next/link"
import { MapPin, Package, ShoppingBag } from "lucide-react"
import { TritonisShopAuthForm } from "./auth-form"
import { TritonisShopLogo } from "./logo"

export function TritonisShopAuthScreen({
  mode,
  nextHref,
  loginHref,
  registerHref,
  fromCheckout = false,
}: {
  mode: "login" | "register"
  nextHref: string
  loginHref: string
  registerHref: string
  fromCheckout?: boolean
}) {
  const isLogin = mode === "login"

  return (
    <div className="ts-auth-screen">
      <aside className="ts-auth-brand" aria-hidden={false}>
        <TritonisShopLogo variant="header" animated={false} priority className="ts-auth-logo" />
        <p className="ts-auth-kicker">Espace client</p>
        <h2>Un compte, toutes vos commandes.</h2>
        <p className="ts-auth-lead">
          Panier conservé, suivi de colis et adresses enregistrées — pour commander en quelques clics.
        </p>
        <ul className="ts-auth-points">
          <li>
            <ShoppingBag className="h-4 w-4" />
            Votre panier reste disponible sans compte
          </li>
          <li>
            <Package className="h-4 w-4" />
            Suivi de chaque colis dès la confirmation
          </li>
          <li>
            <MapPin className="h-4 w-4" />
            Adresses enregistrées pour livrer plus vite
          </li>
        </ul>
      </aside>

      <div className="ts-auth-panel">
        <div className="ts-auth-card">
          {fromCheckout ? (
            <p className="ts-auth-notice">Votre panier est conservé. Connectez-vous pour valider la commande.</p>
          ) : null}

          <div className="ts-auth-tabs" role="tablist">
            <Link href={loginHref} className={isLogin ? "is-on" : ""} role="tab" aria-selected={isLogin}>
              Connexion
            </Link>
            <Link href={registerHref} className={!isLogin ? "is-on" : ""} role="tab" aria-selected={!isLogin}>
              Inscription
            </Link>
          </div>

          <h1>{isLogin ? "Bon retour" : "Créer un compte"}</h1>
          <p className="ts-auth-sub">
            {isLogin
              ? "Entrez votre e-mail et votre mot de passe pour continuer."
              : "Quelques informations, puis vous pourrez valider votre commande."}
          </p>

          <TritonisShopAuthForm mode={mode} nextHref={nextHref} />
        </div>
      </div>
    </div>
  )
}
