import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { CheckCircle2 } from "lucide-react"
import { OperationHeader } from "@/components/amen/operation-header"

export default async function OperationCompletedPage() {
  const session = await auth()

  if (!session?.user) {
    redirect("/amen/access")
  }

  // Rediriger les admins vers leur espace admin
  if (session.user.role === "ADMIN" || session.user.role === "AGENT") {
    redirect("/admin")
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-amen-bg via-amen-bg-card to-amen-bg px-4">
      <Card className="w-full max-w-2xl shadow-xl">
        <CardHeader className="space-y-1 text-center">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-green-100">
            <CheckCircle2 className="h-12 w-12 text-green-600" />
          </div>
          <CardTitle className="text-3xl font-bold text-amen-primary">
            Opération terminée
          </CardTitle>
          <CardDescription className="text-lg">
            Votre opération a été complétée avec succès
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 text-center">
          <p className="text-gray-600">
            Merci d&apos;avoir fait confiance à AMEN Global. Votre opération est maintenant terminée.
          </p>
          <p className="text-sm text-gray-500">
            Pour toute question ou assistance supplémentaire, n&apos;hésitez pas à nous contacter.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
