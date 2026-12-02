'use client'

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { createQuoteRequest } from "@/app/actions/quote-request"
import { CheckCircle2 } from "lucide-react"
import { PhoneField, countPhoneDigits } from "@/components/trading/phone-field"
import { CountrySelect } from "@/components/trading/country-select"
import { getDialCode } from "@/lib/phone-codes"

interface VehicleQuoteRequestProps {
  vehicleId: string
  vehicleName: string
}

type FieldErrors = {
  name?: string
  email?: string
  phone?: string
  destinationCountry?: string
}

function validateQuoteForm(data: {
  name: string
  email: string
  phone: string
  destinationCountry: string
}): FieldErrors {
  const errors: FieldErrors = {}
  const name = data.name.trim()
  const email = data.email.trim()

  if (name.length < 2) {
    errors.name = "Indiquez votre nom complet."
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Indiquez une adresse email valide."
  }

  const phoneDigits = countPhoneDigits(data.phone)
  if (phoneDigits === 0) {
    errors.phone = "Indiquez votre numéro de téléphone."
  } else if (phoneDigits < 6 || phoneDigits > 15) {
    errors.phone = "Le numéro doit contenir entre 6 et 15 chiffres."
  }

  if (!data.destinationCountry.trim()) {
    errors.destinationCountry = "Sélectionnez le pays de destination."
  }

  return errors
}

export function VehicleQuoteRequest({ vehicleId, vehicleName }: VehicleQuoteRequestProps) {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    destinationCountry: "",
    message: ""
  })
  const [phoneCountry, setPhoneCountry] = useState("TN")
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const clearFieldError = (field: keyof FieldErrors) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    const errors = validateQuoteForm(formData)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setIsSubmitting(true)

    const dialCode = getDialCode(phoneCountry)
    const fullPhone =
      dialCode && formData.phone.trim()
        ? `${dialCode} ${formData.phone.trim()}`
        : formData.phone.trim()

    const result = await createQuoteRequest({
      ...formData,
      name: formData.name.trim(),
      email: formData.email.trim(),
      phone: fullPhone,
      vehicleId,
      source: "vehicle_page",
      metadata: {
        vehicleName,
        referrer: typeof window !== 'undefined' ? window.location.href : undefined
      }
    })

    setIsSubmitting(false)
    
    if (result.success) {
      setSubmitted(true)
      setTimeout(() => {
        setSubmitted(false)
        setFormData({ name: "", email: "", phone: "", destinationCountry: "", message: "" })
        setPhoneCountry("TN")
        setFieldErrors({})
      }, 3000)
    } else {
      setError(result.error || "Une erreur est survenue")
    }
  }

  return (
    <Card className="border-gold/20 bg-trading-bg-card shadow-lg">
      <CardHeader>
        <CardTitle className="text-xl text-gold font-serif">
          Demander un devis personnalisé
        </CardTitle>
      </CardHeader>
      <CardContent>
        {submitted ? (
          <div className="text-center py-4">
            <div className="flex justify-center mb-4">
              <div className="p-3 bg-gold/10 rounded-full">
                <CheckCircle2 className="h-8 w-8 text-gold" />
              </div>
            </div>
            <p className="text-gold font-semibold text-lg mb-2">Demande envoyée !</p>
            <p className="text-sm text-trading-text-light">
              Notre équipe vous contactera sous 24h.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <Label htmlFor="name" className="text-trading-text-dark font-semibold">
                Nom complet *
              </Label>
              <Input
                id="name"
                required
                value={formData.name}
                onChange={(e) => {
                  setFormData({ ...formData, name: e.target.value })
                  clearFieldError("name")
                }}
                aria-invalid={!!fieldErrors.name}
                className={`mt-1 bg-trading-bg-card border-2 text-trading-text-dark focus:border-gold ${
                  fieldErrors.name ? "border-red-400" : "border-gold/20"
                }`}
                placeholder="Votre nom complet"
              />
              {fieldErrors.name && (
                <p className="mt-1 text-sm text-red-600">{fieldErrors.name}</p>
              )}
            </div>
            <div>
              <Label htmlFor="email" className="text-trading-text-dark font-semibold">
                Email *
              </Label>
              <Input
                id="email"
                type="email"
                required
                value={formData.email}
                onChange={(e) => {
                  setFormData({ ...formData, email: e.target.value })
                  clearFieldError("email")
                }}
                aria-invalid={!!fieldErrors.email}
                className={`mt-1 bg-trading-bg-card border-2 text-trading-text-dark focus:border-gold ${
                  fieldErrors.email ? "border-red-400" : "border-gold/20"
                }`}
                placeholder="votre@email.com"
              />
              {fieldErrors.email && (
                <p className="mt-1 text-sm text-red-600">{fieldErrors.email}</p>
              )}
            </div>
            <div>
              <Label htmlFor="phone" className="text-trading-text-dark font-semibold">
                Téléphone *
              </Label>
              <PhoneField
                countryCode={phoneCountry}
                onCountryCodeChange={setPhoneCountry}
                number={formData.phone}
                onNumberChange={(value) => {
                  setFormData({ ...formData, phone: value })
                  clearFieldError("phone")
                }}
                codeLabel="Indicatif téléphonique"
                numberPlaceholder="XX XXX XXX"
                required
                invalid={!!fieldErrors.phone}
              />
              {fieldErrors.phone && (
                <p className="mt-1 text-sm text-red-600">{fieldErrors.phone}</p>
              )}
            </div>
            <div>
              <Label htmlFor="destinationCountry" className="text-trading-text-dark font-semibold">
                Pays de destination *
              </Label>
              <CountrySelect
                id="destinationCountry"
                value={formData.destinationCountry}
                onChange={(value) => {
                  setFormData({ ...formData, destinationCountry: value })
                  clearFieldError("destinationCountry")
                }}
                required
                invalid={!!fieldErrors.destinationCountry}
              />
              {fieldErrors.destinationCountry && (
                <p className="mt-1 text-sm text-red-600">{fieldErrors.destinationCountry}</p>
              )}
            </div>
            <div>
              <Label htmlFor="message" className="text-trading-text-dark font-semibold">
                Message
              </Label>
              <Textarea
                id="message"
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                className="mt-1 bg-trading-bg-card border-2 border-gold/20 text-trading-text-dark focus:border-gold min-h-[100px] resize-none"
                placeholder="Informations complémentaires, questions..."
              />
            </div>
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}
            <Button 
              type="submit" 
              disabled={isSubmitting} 
              variant="luxury" 
              className="w-full font-semibold"
            >
              {isSubmitting ? "Envoi en cours..." : "Demander un devis"}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
