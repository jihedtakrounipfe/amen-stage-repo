import Anthropic from "@anthropic-ai/sdk"
import { GoogleGenerativeAI } from "@google/generative-ai"
import { matchGovernorate } from "@/lib/ops/tunisia"

/** Ce que l'on sait lire sur une patente, un extrait RNE ou une CIN tunisienne. */
export type PartyScan = {
  documentType: "PATENTE" | "RNE" | "CIN_RECTO" | "CIN_VERSO" | "AUTRE"
  name: string
  legalForm: string
  taxId: string
  rne: string
  cin: string
  firstName: string
  lastName: string
  birthDate: string
  address: string
  governorate: string
  delegation: string
  city: string
  activity: string
  phone: string
  notes: string
}

const FIELDS: Array<[keyof PartyScan, string]> = [
  ["documentType", "PATENTE, RNE, CIN_RECTO, CIN_VERSO ou AUTRE"],
  ["name", "raison sociale, dénomination ou enseigne du commerce (pas le nom de la personne sur une CIN)"],
  ["legalForm", "forme juridique (SARL, SUARL, SA, personne physique…)"],
  ["taxId", "matricule fiscal tel qu'écrit, avec des « / » : 1234567/A/A/M/000 (numéro, clé, code TVA, catégorie, établissement) ; certaines pièces n'en montrent qu'une partie, recopie-la sans la compléter"],
  ["rne", "identifiant unique RNE (7 chiffres + 1 lettre, ex. 1234567A)"],
  ["cin", "numéro de CIN, 8 chiffres"],
  ["firstName", "prénom du titulaire ou du gérant, en lettres latines"],
  ["lastName", "nom de famille du titulaire ou du gérant, en lettres latines"],
  ["birthDate", "date de naissance au format JJ/MM/AAAA"],
  ["address", "adresse complète, en français"],
  ["governorate", "gouvernorat tunisien (ex. Tozeur, Sfax, Ben Arous)"],
  ["delegation", "délégation (ex. Nefta, Sakiet Ezzit)"],
  ["city", "localité ou ville"],
  ["activity", "activité déclarée, en français"],
  ["phone", "téléphone s'il est écrit"],
  ["notes", "remarque courte : partie illisible, document expiré, doute sur un chiffre"],
]

const SCHEMA = {
  type: "object",
  properties: Object.fromEntries(FIELDS.map(([key, description]) => [key, key === "documentType" ? { type: "string", enum: ["PATENTE", "RNE", "CIN_RECTO", "CIN_VERSO", "AUTRE"], description } : { type: "string", description }])),
  required: FIELDS.map(([key]) => key),
  additionalProperties: false,
}

const PROMPT = `Tu lis une pièce administrative tunisienne (patente / déclaration d'existence, extrait du Registre national des entreprises, ou carte d'identité nationale recto ou verso), photographiée ou scannée, pour pré-remplir la fiche d'un client ou d'un fournisseur.

Règles :
- Recopie seulement ce qui est écrit sur la pièce. Un champ absent ou illisible reste une chaîne vide : n'invente rien, ne devine pas un chiffre.
- Le texte peut être en arabe. Les noms et prénoms sont translittérés en lettres latines selon l'usage tunisien (محمد → Mohamed, الطرابلسي → Trabelsi, بن علي → Ben Ali). Sur une CIN, اللقب est le nom de famille et الاسم le prénom ; garde seulement le prénom du titulaire (sans « بن » + prénom du père).
- Adresse, activité et localité sont traduites en français.
- Chiffres arabes orientaux (٠١٢٣) convertis en chiffres usuels.
- Sur une CIN, laisse « name » vide.

Champs :
${FIELDS.map(([key, description]) => `- ${key} : ${description}`).join("\n")}`

function clean(raw: Record<string, unknown>): PartyScan {
  const text = (key: keyof PartyScan, max = 191) => String(raw[key] ?? "").replace(/\s+/g, " ").trim().slice(0, max)
  const type = text("documentType")
  const cin = text("cin").replace(/\D/g, "")
  const governorate = matchGovernorate(text("governorate")) ?? ""
  return {
    documentType: (["PATENTE", "RNE", "CIN_RECTO", "CIN_VERSO"].includes(type) ? type : "AUTRE") as PartyScan["documentType"],
    name: text("name", 120),
    legalForm: text("legalForm", 60),
    taxId: text("taxId", 40).toUpperCase(),
    rne: text("rne", 40).toUpperCase().replace(/\s/g, ""),
    cin: cin.length === 8 ? cin : "",
    firstName: text("firstName", 60),
    lastName: text("lastName", 60),
    birthDate: text("birthDate", 10),
    address: text("address"),
    governorate,
    delegation: text("delegation", 80),
    city: text("city", 80),
    activity: text("activity", 120),
    phone: text("phone", 40),
    notes: text("notes", 300),
  }
}

export function scanConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.GEMINI_API_KEY)
}

async function withClaude(data: string, mediaType: string) {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 50_000, maxRetries: 1 })
  const source =
    mediaType === "application/pdf"
      ? ({ type: "document", source: { type: "base64", media_type: "application/pdf", data } } as const)
      : ({ type: "image", source: { type: "base64", media_type: mediaType as "image/jpeg" | "image/png" | "image/webp" | "image/gif", data } } as const)
  const response = await client.messages.create({
    model: process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
    max_tokens: 4000,
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
    messages: [{ role: "user", content: [source, { type: "text", text: PROMPT }] }],
  })
  if (response.stop_reason === "refusal") throw new Error("Lecture refusée")
  const block = response.content.find((item) => item.type === "text")
  if (!block || block.type !== "text") throw new Error("Réponse vide")
  return JSON.parse(block.text) as Record<string, unknown>
}

async function withGemini(data: string, mediaType: string) {
  const client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY as string)
  const models = [...new Set([process.env.GEMINI_SCAN_MODEL, "gemini-flash-latest", "gemini-flash-lite-latest"].filter(Boolean) as string[])]
  let lastError: unknown = null
  // Un modèle surchargé (503) ou retiré (404) passe la main au suivant.
  for (const name of models) {
    try {
      const model = client.getGenerativeModel({ model: name, generationConfig: { responseMimeType: "application/json" } })
      const result = await model.generateContent([{ inlineData: { data, mimeType: mediaType } }, { text: `${PROMPT}\n\nRéponds par un seul objet JSON avec exactement ces clés.` }])
      const raw = result.response.text().replace(/^```(?:json)?\s*|\s*```$/g, "")
      return JSON.parse(raw) as Record<string, unknown>
    } catch (error) {
      lastError = error
    }
  }
  throw lastError
}

/** Lit la pièce avec Claude, puis Gemini si Claude n'est pas configuré ou échoue. */
export async function scanPartyDocument(bytes: Buffer, mediaType: string): Promise<{ scan: PartyScan; engine: "claude" | "gemini" }> {
  const data = bytes.toString("base64")
  let lastError: unknown = null
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      return { scan: clean(await withClaude(data, mediaType)), engine: "claude" }
    } catch (error) {
      lastError = error
    }
  }
  if (process.env.GEMINI_API_KEY) {
    try {
      return { scan: clean(await withGemini(data, mediaType)), engine: "gemini" }
    } catch (error) {
      lastError = error
    }
  }
  if (!lastError) throw new Error("Lecture automatique non configurée : ajoutez ANTHROPIC_API_KEY (ou GEMINI_API_KEY) dans Vercel")
  console.error("party-scan", lastError)
  throw new Error("La pièce n’a pas pu être lue. Reprenez la photo bien à plat, nette et sans reflet.")
}

/** Valeurs à proposer dans le formulaire (noms de champs du formulaire). */
export function scanToForm(scan: PartyScan, target: "client" | "fournisseur") {
  const person = [scan.firstName, scan.lastName].filter(Boolean).join(" ")
  const isCin = scan.documentType.startsWith("CIN")
  const values: Record<string, string> = {
    name: scan.name || (target === "fournisseur" && isCin ? person : ""),
    taxId: scan.taxId,
    rne: scan.rne,
    cin: scan.cin,
    address: scan.address,
    governorate: scan.governorate,
    delegation: scan.delegation,
    city: scan.city || scan.delegation,
    phone: scan.phone,
  }
  if (target === "client") {
    values.managerName = person
  } else {
    values.contactName = person
  }
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value))
}
