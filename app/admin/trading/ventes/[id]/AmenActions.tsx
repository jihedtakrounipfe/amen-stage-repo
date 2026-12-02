'use client'

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { notifyAmenTeam, createAmenDossierFromSale } from "@/app/actions/amen-integration"
import { Mail, FileText, ArrowRight } from "lucide-react"
import { useRouter } from "next/navigation"

interface AmenActionsProps {
  saleId: string
  hasDossier: boolean
}

export function AmenActions({ saleId, hasDossier }: AmenActionsProps) {
  const [isNotifying, setIsNotifying] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null)
  const router = useRouter()

  const handleNotify = async () => {
    setIsNotifying(true)
    setMessage(null)
    const result = await notifyAmenTeam(saleId)
    setIsNotifying(false)
    
    if (result.success) {
      setMessage({ type: 'success', text: result.message || 'Notification envoyée' })
      setTimeout(() => setMessage(null), 3000)
    } else {
      setMessage({ type: 'error', text: result.error || 'Erreur lors de l\'envoi' })
    }
  }

  const handleCreateDossier = async () => {
    setIsCreating(true)
    setMessage(null)
    const result = await createAmenDossierFromSale(saleId)
    setIsCreating(false)
    
    if (result.success) {
      setMessage({ type: 'success', text: result.message || 'Dossier créé' })
      router.refresh()
      setTimeout(() => setMessage(null), 3000)
    } else {
      setMessage({ type: 'error', text: result.error || 'Erreur lors de la création' })
    }
  }

  return (
    <Card className="border-[#3E4E6F]/20 bg-white dark:bg-slate-800">
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Actions Amen Global
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {hasDossier && (
          <div className="p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
            <p className="text-sm text-blue-800 dark:text-blue-200">
              Un dossier Amen existe déjà pour cette vente
            </p>
          </div>
        )}
        
        <div className="flex flex-col gap-2">
          <Button
            onClick={handleNotify}
            disabled={isNotifying || isCreating}
            variant="outline"
            className="w-full justify-start gap-2"
          >
            <Mail className="h-4 w-4" />
            {isNotifying ? "Envoi..." : "Notifier Amen Global"}
          </Button>
          
          {!hasDossier && (
            <Button
              onClick={handleCreateDossier}
              disabled={isNotifying || isCreating}
              variant="outline"
              className="w-full justify-start gap-2"
            >
              <FileText className="h-4 w-4" />
              {isCreating ? "Création..." : "Créer dossier Amen"}
            </Button>
          )}
          
          {hasDossier && (
            <Button
              onClick={() => router.push(`/admin/amen/dossiers`)}
              variant="outline"
              className="w-full justify-start gap-2"
            >
              <ArrowRight className="h-4 w-4" />
              Voir les dossiers Amen
            </Button>
          )}
        </div>
        
        {message && (
          <div className={`p-3 rounded-lg text-sm ${
            message.type === 'success' 
              ? 'bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-200 border border-green-200 dark:border-green-800'
              : 'bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-200 border border-red-200 dark:border-red-800'
          }`}>
            {message.text}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
