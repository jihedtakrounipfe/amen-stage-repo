"use client"

import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useSession } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { LogIn, AlertCircle, Mail, Lock } from "lucide-react"
import { authenticateClientAndGenerateToken } from "@/app/actions/client-access-token"
import { safeInternalPath } from "@/lib/appsec-paths"

export default function ClientAccessPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { data: session, status } = useSession()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")

  // Rediriger les admins connectés vers leur espace admin
  useEffect(() => {
    if (status === "authenticated" && session?.user) {
      if (session.user.role === "ADMIN" || session.user.role === "AGENT") {
        router.push("/admin")
        router.refresh()
      }
    }
  }, [status, session, router])

  // Récupérer l'erreur depuis les query params si présente
  const errorParam = searchParams.get("error")
  if (errorParam && !error) {
    setError(errorParam)
  }

  const callbackUrl = safeInternalPath(searchParams.get("callbackUrl"), "/amen/dashboard")

  // Afficher un chargement pendant la vérification de la session
  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-amen-bg via-amen-bg-card to-amen-bg px-4">
        <Card className="w-full max-w-md shadow-xl">
          <CardContent className="py-12 text-center">
            <p className="text-gray-500">Vérification de la session...</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Ne pas afficher le formulaire si l'admin est connecté (redirection en cours)
  if (status === "authenticated" && session?.user && (session.user.role === "ADMIN" || session.user.role === "AGENT")) {
    return null
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setIsLoading(true)

    try {
      // Valider les champs avant l'appel
      if (!email || !password || email.trim() === "" || password.trim() === "") {
        setError("Email et mot de passe requis")
        setIsLoading(false)
        return
      }

      // Authentifier le client et générer un token (sans créer de session NextAuth)
      const result = await authenticateClientAndGenerateToken(email.trim(), password.trim())

      if (!result || typeof result !== "object") {
        setError("Erreur lors de la connexion")
        setIsLoading(false)
        return
      }

      // Type guard pour vérifier si c'est une erreur
      if ("error" in result) {
        setError(result.error)
        setIsLoading(false)
        return
      }

      // Type guard pour vérifier si c'est un succès
      if ("success" in result && result.success && "token" in result && result.token) {
        // Stocker le token dans un cookie via une API route
        const response = await fetch("/api/client-access/set-token", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ token: result.token }),
        })

        if (!response.ok) {
          setError("Erreur lors de la connexion")
          setIsLoading(false)
          return
        }

        // Rediriger vers le dashboard ou l'opération
        if ("operationId" in result && result.operationId) {
          router.push(`/amen/operation/${result.operationId}`)
        } else {
          router.push(callbackUrl)
        }
        router.refresh()
      } else {
        setError("Erreur lors de la connexion")
        setIsLoading(false)
      }
    } catch (err) {
      console.error("Login error:", err)
      setError("Une erreur est survenue lors de la connexion")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-amen-bg via-amen-bg-card to-amen-bg px-4">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="space-y-1 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amen-primary/10">
            <LogIn className="h-8 w-8 text-amen-primary" />
          </div>
          <CardTitle className="text-2xl font-bold text-amen-primary">
            Connexion
          </CardTitle>
          <CardDescription>
            Connectez-vous à votre espace client
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {error && (
              <div className="flex items-center gap-2 rounded-md bg-red-50 p-3 text-sm text-red-600">
                <AlertCircle className="h-4 w-4" />
                <span>{error}</span>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <Input
                  id="email"
                  type="email"
                  placeholder="votre@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="pl-10"
                  autoFocus
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Mot de passe</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="pl-10"
                />
              </div>
            </div>
          </CardContent>
          <CardContent>
            <Button
              type="submit"
              className="w-full bg-amen-primary hover:bg-amen-primary-dark"
              disabled={isLoading}
            >
              {isLoading ? "Connexion..." : "Se connecter"}
            </Button>
          </CardContent>
        </form>
      </Card>
    </div>
  )
}
