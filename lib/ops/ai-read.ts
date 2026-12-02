import Anthropic from "@anthropic-ai/sdk"
import { GoogleGenerativeAI } from "@google/generative-ai"

/**
 * Lecture d'une photo ou d'un PDF par l'IA, réponse JSON conforme au schéma.
 * Claude d'abord (ANTHROPIC_API_KEY), Gemini ensuite (GEMINI_API_KEY) si Claude manque ou échoue.
 */
export async function readDocumentJson({
  bytes,
  mediaType,
  prompt,
  schema,
  maxTokens = 8000,
}: {
  bytes: Buffer
  mediaType: string
  prompt: string
  schema: Record<string, unknown>
  maxTokens?: number
}): Promise<{ data: Record<string, unknown>; engine: "claude" | "gemini" }> {
  const data = bytes.toString("base64")
  let lastError: unknown = null
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      return { data: await withClaude(data, mediaType, prompt, schema, maxTokens), engine: "claude" }
    } catch (error) {
      lastError = error
    }
  }
  if (process.env.GEMINI_API_KEY) {
    try {
      return { data: await withGemini(data, mediaType, prompt), engine: "gemini" }
    } catch (error) {
      lastError = error
    }
  }
  if (!lastError) throw new Error("Lecture automatique non configurée : ajoutez ANTHROPIC_API_KEY (ou GEMINI_API_KEY) dans Vercel")
  console.error("ai-read", lastError)
  throw new Error("Le document n’a pas pu être lu. Reprenez la photo bien à plat, nette, en entier et sans reflet.")
}

async function withClaude(data: string, mediaType: string, prompt: string, schema: Record<string, unknown>, maxTokens: number) {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 55_000, maxRetries: 1 })
  const source =
    mediaType === "application/pdf"
      ? ({ type: "document", source: { type: "base64", media_type: "application/pdf", data } } as const)
      : ({ type: "image", source: { type: "base64", media_type: mediaType as "image/jpeg" | "image/png" | "image/webp" | "image/gif", data } } as const)
  const response = await client.messages.create({
    model: process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
    max_tokens: maxTokens,
    output_config: { effort: "low", format: { type: "json_schema", schema } },
    messages: [{ role: "user", content: [source, { type: "text", text: prompt }] }],
  })
  if (response.stop_reason === "refusal") throw new Error("Lecture refusée")
  if (response.stop_reason === "max_tokens") throw new Error("Réponse coupée")
  const block = response.content.find((item) => item.type === "text")
  if (!block || block.type !== "text") throw new Error("Réponse vide")
  return JSON.parse(block.text) as Record<string, unknown>
}

async function withGemini(data: string, mediaType: string, prompt: string) {
  const client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY as string)
  const models = [...new Set([process.env.GEMINI_SCAN_MODEL, "gemini-flash-latest", "gemini-flash-lite-latest"].filter(Boolean) as string[])]
  let lastError: unknown = null
  for (const name of models) {
    try {
      const model = client.getGenerativeModel({ model: name, generationConfig: { responseMimeType: "application/json" } })
      const result = await model.generateContent([{ inlineData: { data, mimeType: mediaType } }, { text: `${prompt}\n\nRéponds par un seul objet JSON avec exactement ces clés.` }])
      return JSON.parse(result.response.text().replace(/^```(?:json)?\s*|\s*```$/g, "")) as Record<string, unknown>
    } catch (error) {
      lastError = error
    }
  }
  throw lastError
}

/**
 * Analyse sur des données chiffrées (sans document) : réponse JSON conforme au schéma.
 * Claude en flux (longues réponses sans coupure réseau), Gemini en secours.
 */
export async function askJson({
  system,
  prompt,
  schema,
  maxTokens = 24000,
}: {
  system: string
  prompt: string
  schema: Record<string, unknown>
  maxTokens?: number
}): Promise<{ data: Record<string, unknown>; engine: "claude" | "gemini"; model: string }> {
  let lastError: unknown = null
  if (process.env.ANTHROPIC_API_KEY) {
    const model = process.env.ANTHROPIC_BRAIN_MODEL || process.env.ANTHROPIC_MODEL || "claude-opus-5-5"
    try {
      const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 280_000, maxRetries: 1 })
      const stream = client.messages.stream({
        model,
        max_tokens: maxTokens,
        thinking: { type: "adaptive" },
        output_config: { effort: "medium", format: { type: "json_schema", schema } },
        system,
        messages: [{ role: "user", content: prompt }],
      })
      const response = await stream.finalMessage()
      if (response.stop_reason === "refusal") throw new Error("Analyse refusée")
      if (response.stop_reason === "max_tokens") throw new Error("Réponse coupée")
      const block = response.content.find((item) => item.type === "text")
      if (!block || block.type !== "text") throw new Error("Réponse vide")
      return { data: JSON.parse(block.text) as Record<string, unknown>, engine: "claude", model }
    } catch (error) {
      lastError = error
    }
  }
  if (process.env.GEMINI_API_KEY) {
    const client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY)
    for (const name of [...new Set([process.env.GEMINI_BRAIN_MODEL, "gemini-pro-latest", "gemini-flash-latest"].filter(Boolean) as string[])]) {
      try {
        const model = client.getGenerativeModel({ model: name, systemInstruction: system, generationConfig: { responseMimeType: "application/json" } })
        const result = await model.generateContent(`${prompt}\n\nRéponds par un seul objet JSON qui suit exactement ce schéma :\n${JSON.stringify(schema)}`)
        return { data: JSON.parse(result.response.text().replace(/^```(?:json)?\s*|\s*```$/g, "")) as Record<string, unknown>, engine: "gemini", model: name }
      } catch (error) {
        lastError = error
      }
    }
  }
  if (!lastError) throw new Error("Analyse IA non configurée : ajoutez ANTHROPIC_API_KEY (ou GEMINI_API_KEY) dans Vercel")
  console.error("ai-brain", lastError)
  throw new Error("L’analyse n’a pas abouti. Réessayez dans un instant.")
}
