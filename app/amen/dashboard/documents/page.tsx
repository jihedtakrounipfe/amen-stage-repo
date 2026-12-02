"use client"

import { useState } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { uploadDocument } from "@/app/actions/document"

export default function DocumentsPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const [file, setFile] = useState<File | null>(null)
  const [documentType, setDocumentType] = useState<string>("")
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccess("")

    if (!file) {
      setError("Veuillez sélectionner un fichier")
      return
    }

    if (!documentType) {
      setError("Veuillez sélectionner un type de document")
      return
    }

    setIsUploading(true)

    try {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("type", documentType)
      formData.append("name", file.name)

      const result = await uploadDocument(formData)

      if (result.error) {
        setError(result.error)
      } else {
        setSuccess("Document uploadé avec succès!")
        setFile(null)
        setDocumentType("")
        setTimeout(() => {
          router.push("/dashboard")
        }, 2000)
      }
    } catch (err) {
      setError("Une erreur est survenue lors de l'upload")
    } finally {
      setIsUploading(false)
    }
  }

  if (!session) {
    router.push("/login")
    return null
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-8 text-4xl font-bold text-amen-blue">
          Déposer un document
        </h1>

        <Card>
          <CardHeader>
            <CardTitle>Nouveau document</CardTitle>
            <CardDescription>
              Téléchargez vos documents (Passeport, CIN, CG, BL, etc.)
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              {error && (
                <div className="rounded-md bg-red-50 p-3 text-sm text-red-600">
                  {error}
                </div>
              )}
              {success && (
                <div className="rounded-md bg-green-50 p-3 text-sm text-green-600">
                  {success}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="type">Type de document</Label>
                <Select value={documentType} onValueChange={setDocumentType}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner un type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PASSPORT">Passeport</SelectItem>
                    <SelectItem value="CIN">Carte d&apos;identité nationale</SelectItem>
                    <SelectItem value="CG">Carte grise</SelectItem>
                    <SelectItem value="BL">Bon de livraison</SelectItem>
                    <SelectItem value="OTHER">Autre</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="file">Fichier</Label>
                <Input
                  id="file"
                  type="file"
                  onChange={handleFileChange}
                  accept=".pdf,.jpg,.jpeg,.png"
                  required
                />
                {file && (
                  <p className="text-sm text-gray-600">
                    Fichier sélectionné: {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                  </p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full bg-amen-blue"
                disabled={isUploading}
              >
                {isUploading ? "Upload en cours..." : "Télécharger"}
              </Button>
            </CardContent>
          </form>
        </Card>
      </div>
    </div>
  )
}
