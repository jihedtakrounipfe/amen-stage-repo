const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}

/** Échappe une valeur avant de l'insérer dans un gabarit HTML (e-mails, contenus générés côté serveur). */
export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (char) => HTML_ESCAPES[char])
}

/** Texte multiligne échappé, retours à la ligne convertis en <br>. */
export function escapeHtmlMultiline(value: unknown): string {
  return escapeHtml(value).replace(/\r?\n/g, "<br>")
}

/** Valeur d'en-tête e-mail (sujet, nom) : sans CR/LF ni caractères de contrôle, longueur bornée. */
export function headerSafe(value: unknown, max = 200): string {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
}

/** URL utilisable dans un attribut href d'e-mail : http(s) ou chemin relatif uniquement. */
export function safeHref(value: unknown): string {
  const raw = String(value ?? "").trim()
  if (/^https?:\/\//i.test(raw)) return escapeHtml(raw)
  if (raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\")) return escapeHtml(raw)
  return "#"
}

const JSON_LD_ESCAPES: Record<string, string> = {
  "<": "\\u003c",
  ">": "\\u003e",
  "&": "\\u0026",
  "\u2028": "\\u2028",
  "\u2029": "\\u2029",
}

/**
 * Sérialise un objet pour <script type="application/ld+json">.
 * JSON.stringify seul laisse passer « </script> » : une donnée catalogue suffirait à fermer la balise.
 */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value ?? null).replace(/[<>&\u2028\u2029]/g, (char) => JSON_LD_ESCAPES[char])
}
