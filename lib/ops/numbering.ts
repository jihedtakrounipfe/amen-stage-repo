import { Prisma } from "@prisma/client"

/**
 * Deux enregistrements simultanés (ex. ventes hors ligne envoyées ensemble au retour du réseau)
 * peuvent calculer le même numéro : le second est refusé par la base (numéro unique).
 * On recommence alors l'opération, qui prend le numéro suivant.
 */
export async function withNumberRetry<T>(run: () => Promise<T>, attempts = 5): Promise<T> {
  let last: unknown
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await run()
    } catch (error) {
      last = error
      const target = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" ? String((error.meta as { target?: unknown })?.target ?? "") : ""
      // Seul un numéro en double justifie de recommencer (pas une clé d'idempotence ou autre).
      if (!target.includes("number")) throw error
      await new Promise((resolve) => setTimeout(resolve, 40 + Math.random() * 120))
    }
  }
  throw last
}

/** Numéro suivant d'une série « PRÉFIXE-0001 », d'après le plus grand numéro existant (pas un comptage). */
export function nextInSeries(last: string | null | undefined, prefix: string, width = 4) {
  const seq = last ? Number(last.slice(prefix.length)) + 1 : 1
  return `${prefix}${String(Number.isFinite(seq) && seq > 0 ? seq : 1).padStart(width, "0")}`
}
