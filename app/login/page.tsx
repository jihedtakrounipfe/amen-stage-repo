"use client"

import { useEffect, useState, Suspense } from "react"
import { getProviders, signIn } from "next-auth/react"
import { useSearchParams } from "next/navigation"
import { getCompanyName } from "@/lib/brand"
import { isOpsPublicHost } from "@/lib/ops/host"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Shield, Lock, Mail, KeyRound, ArrowRight, Building2 } from "lucide-react"

const TRADING_DISPLAY_NAME = getCompanyName("trading")

function LoginForm() {
  const searchParams = useSearchParams()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(() => {
    const code = searchParams.get("error")
    if (!code) return ""
    if (code === "GoogleNoAccount" || code === "AccessDenied")
      return "Ce compte Google n’est lié à aucun utilisateur. Demandez à l’administrateur de créer votre compte avec cette adresse e-mail."
    if (code === "OAuthAccountNotLinked") return "Cette adresse est déjà utilisée avec un autre mode de connexion. Connectez-vous avec votre mot de passe."
    if (code === "Configuration") return "Connexion Google indisponible pour le moment."
    return "Connexion impossible. Réessayez."
  })

  // Sur l'app (app.amenglobal.tn), l'accueil est « / » ; ailleurs, l'administration.
  // Lu après l'affichage (le serveur ne connaît pas l'adresse) : pas d'écart entre serveur et navigateur.
  const [onApp, setOnApp] = useState(false)
  useEffect(() => setOnApp(isOpsPublicHost(window.location.hostname)), [])
  const defaultTarget = onApp ? "/" : "/admin"
  const title = onApp ? "Amen Global" : "Admin Portal"
  const subtitle = onApp ? "Vente & distribution" : TRADING_DISPLAY_NAME
  const asked = searchParams.get("callbackUrl")
  const callbackUrl = asked && !(defaultTarget === "/" && asked.startsWith("/admin")) ? asked : defaultTarget

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setIsLoading(true)

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      })

      if (result?.error) {
        setError(
          (result as { code?: string }).code === "locked"
            ? "Trop d’essais : la connexion est bloquée 15 minutes. Réessayez plus tard ou demandez à l’administrateur de changer votre mot de passe."
            : "Email ou mot de passe incorrect",
        )
      } else if (result?.ok) {
        // Navigation complète : le cookie de session doit être renvoyé
        // au middleware (router.push peut arriver trop tôt / sans cookie).
        const target =
          callbackUrl.startsWith("/") && !callbackUrl.startsWith("//")
            ? callbackUrl
            : defaultTarget
        window.location.assign(target)
        return
      }
    } catch (err) {
      console.error("Login error:", err)
      setError("Une erreur est survenue lors de la connexion")
    } finally {
      setIsLoading(false)
    }
  }

  // Le bouton Google suit la configuration du serveur (identifiants Google présents dans Vercel).
  const [googleEnabled, setGoogleEnabled] = useState(false)
  useEffect(() => {
    getProviders()
      .then((providers) => setGoogleEnabled(Boolean(providers?.google)))
      .catch(() => setGoogleEnabled(false))
  }, [])

  const handleGoogleSignIn = () => {
    signIn("google", { callbackUrl })
  }

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-purple-50/20 to-slate-50">
      {/* Partie gauche - Branding et illustration */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
        {/* Gradient de fond - Purple to Black */}
        <div className="absolute inset-0 bg-gradient-to-br from-purple-600 via-purple-800 to-black" />
        
        {/* Motif de grille */}
        <div className="absolute inset-0 bg-grid-white/[0.05] bg-[size:20px_20px]" />
        
        {/* Overlay avec gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        
        {/* Formes décoratives animées */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-purple-500/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-purple-900/30 rounded-full blur-3xl animate-pulse delay-1000" />
        
        <div className="relative z-10 flex flex-col justify-between p-12 text-white">
          <div>
            <div className="flex items-center gap-3 mb-8">
              <div className="p-3 bg-white/20 rounded-xl backdrop-blur-md border border-white/20 shadow-lg">
                <Shield className="h-8 w-8" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
                <p className="text-purple-200 text-sm font-medium">{subtitle}</p>
              </div>
            </div>
            
            <div className="space-y-6 mt-16">
              <div className="flex items-start gap-4 group">
                <div className="p-3 bg-white/10 rounded-xl backdrop-blur-sm border border-white/20 group-hover:bg-purple-500/30 transition-all duration-300">
                  <Lock className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg mb-1">Sécurité renforcée</h3>
                  <p className="text-purple-100 text-sm leading-relaxed">
                    Accès sécurisé avec authentification multi-facteurs et chiffrement de bout en bout
                  </p>
                </div>
              </div>
              
              <div className="flex items-start gap-4 group">
                <div className="p-3 bg-white/10 rounded-xl backdrop-blur-sm border border-white/20 group-hover:bg-purple-500/30 transition-all duration-300">
                  <Building2 className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-lg mb-1">Gestion centralisée</h3>
                  <p className="text-purple-100 text-sm leading-relaxed">
                    Gérez {TRADING_DISPLAY_NAME} et Amen Global Assistance depuis une seule interface
                  </p>
                </div>
              </div>
            </div>
          </div>
          
          <div className="text-purple-200 text-sm">
            © {new Date().getFullYear()} {TRADING_DISPLAY_NAME}. Tous droits réservés.
          </div>
        </div>
      </div>

      {/* Partie droite - Formulaire de connexion */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-12">
        <div className="w-full max-w-md">
          {/* Card avec ombre et bordure */}
          <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/20 p-8 sm:p-10">
            <div className="mb-8">
              <div className="flex items-center gap-3 mb-4 lg:hidden">
                <div className="p-2 bg-gradient-to-br from-purple-600 to-black rounded-lg shadow-lg">
                  <Shield className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-900">{title}</h1>
                  <p className="text-sm text-slate-600">{subtitle}</p>
                </div>
              </div>
              
              <h2 className="text-3xl font-bold bg-gradient-to-r from-purple-600 via-purple-800 to-black bg-clip-text text-transparent mb-2">
                Bienvenue
              </h2>
              <p className="text-slate-600">
                {onApp ? "Connectez-vous à votre espace de travail" : "Connectez-vous à votre espace d’administration"}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div className="rounded-xl bg-red-50 border-2 border-red-200 p-4 text-sm text-red-700 flex items-start gap-3 shadow-sm">
                  <div className="mt-0.5 flex-shrink-0">
                    <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <span className="flex-1">{error}</span>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email" className="text-slate-700 font-semibold flex items-center gap-2">
                  <Mail className="h-4 w-4 text-purple-600" />
                  Email
                </Label>
                <div className="relative">
                  <Input
                    id="email"
                    type="email"
                    placeholder="admin@tradingcampany.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-11 h-12 border-2 border-slate-200 focus:border-purple-600 focus:ring-2 focus:ring-purple-500/20 rounded-lg transition-all duration-200"
                    required
                  />
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-slate-700 font-semibold flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-purple-600" />
                  Mot de passe
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-11 h-12 border-2 border-slate-200 focus:border-purple-600 focus:ring-2 focus:ring-purple-500/20 rounded-lg transition-all duration-200"
                    required
                  />
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                </div>
              </div>

              <Button 
                type="submit" 
                className="w-full h-12 bg-gradient-to-r from-purple-600 via-purple-700 to-black hover:from-purple-700 hover:via-purple-800 hover:to-black text-white font-semibold text-base shadow-lg shadow-purple-500/30 hover:shadow-xl hover:shadow-purple-500/40 transition-all duration-300 rounded-lg" 
                disabled={isLoading}
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Connexion en cours...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    Se connecter
                    <ArrowRight className="h-5 w-5" />
                  </span>
                )}
              </Button>

              {googleEnabled && (
                <>
                  <div className="relative my-6">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t border-slate-200" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-white px-4 text-slate-500 font-medium">Ou</span>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full h-12 border-2 border-slate-200 hover:bg-slate-50 hover:border-slate-300 font-medium rounded-lg transition-all duration-200"
                    onClick={handleGoogleSignIn}
                  >
                    <svg className="mr-2 h-5 w-5" viewBox="0 0 24 24">
                      <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                      <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                    </svg>
                    Continuer avec Google
                  </Button>
                </>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-muted-foreground">Chargement...</div>
      </div>
    }>
      <LoginForm />
    </Suspense>
  )
}

