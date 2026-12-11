import { z } from "zod"

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || undefined)

const QUOTE_SOURCES = ["vehicle_page", "contact", "catalog", "whatsapp", "other"] as const

export const publicQuoteRequestSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email().max(190),
  phone: optionalText(40),
  whatsapp: optionalText(40),
  message: optionalText(4000),
  vehicleId: optionalText(64),
  destinationCountry: optionalText(80),
  source: z
    .string()
    .optional()
    .transform((value) => ((QUOTE_SOURCES as readonly string[]).includes(value ?? "") ? value! : "vehicle_page")),
  metadata: z
    .object({
      vehicleName: z.string().transform((value) => value.slice(0, 200)).optional(),
      referrer: z.string().transform((value) => value.slice(0, 500)).optional(),
    })
    .strip()
    .optional(),
})

export type PublicQuoteRequest = z.infer<typeof publicQuoteRequestSchema>

/** Demande de devis publique : champs bornés, métadonnées limitées à une liste blanche (pas d'objet libre en base). */
export function parsePublicQuoteRequest(
  input: unknown
): { ok: true; value: PublicQuoteRequest } | { ok: false; error: string } {
  const parsed = publicQuoteRequestSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Demande invalide : vérifiez le nom, l'e-mail et le message." }
  return { ok: true, value: parsed.data }
}
