import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  escapeHtml,
  isClientAccessTokenShape,
  isMonthKey,
  isPlausibleEmail,
  optionalText,
  safeErrorMessage,
  turnstileSecretFor,
} from "./api-authz-input"
import { contentDispositionHeader, isInlineSafeType, storedFileHeaders } from "./document-download-access"
import { shareContentDisposition } from "./share-download"

describe("messages d'erreur renvoyés par l'API", () => {
  it("garde un message métier court", () => {
    assert.equal(safeErrorMessage(new Error("Ce client n'est pas dans votre portefeuille"), "x"), "Ce client n'est pas dans votre portefeuille")
    assert.equal(safeErrorMessage(new Error("Photo trop lourde (5 Mo maximum)"), "x"), "Photo trop lourde (5 Mo maximum)")
  })

  it("remplace les erreurs de base, réseau, pile, redirection et configuration", () => {
    const leaks = [
      "Invalid `prisma.opsCustomer.create()` invocation: Unique constraint failed on the fields: (`id`)",
      "PrismaClientKnownRequestError: P2002",
      "connect ECONNREFUSED 127.0.0.1:3307",
      "fetch failed",
      "NEXT_REDIRECT",
      "Cannot read properties of undefined (reading 'replace')",
      "TypeError: x is not a function",
      "ANTHROPIC_API_KEY manquante",
      "Missing BLOB token",
      "mysql://user:pass@host/db",
      "ligne 1\nat Object.<anonymous> (C:\\app\\node_modules\\x.js:1:2)",
      "x".repeat(201),
      "",
    ]
    for (const message of leaks) assert.equal(safeErrorMessage(new Error(message), "Erreur générique"), "Erreur générique", message)
  })

  it("ignore ce qui n'est pas une Error", () => {
    assert.equal(safeErrorMessage("chaine", "repli"), "repli")
    assert.equal(safeErrorMessage({ message: "objet" }, "repli"), "repli")
    assert.equal(safeErrorMessage(undefined, "repli"), "repli")
  })
})

describe("validation d'entrée", () => {
  it("le mois d'export est AAAA-MM uniquement", () => {
    assert.equal(isMonthKey("2026-12"), true)
    assert.equal(isMonthKey("2026-01"), true)
    for (const bad of ["2026-13", "2026-00", "2026-1", "26-12", '2026-12"', "2026-12\r\nX-Injected: 1", "' OR 1=1 --", ""]) {
      assert.equal(isMonthKey(bad), false, bad)
    }
  })

  it("le HTML d'un e-mail de contact est échappé", () => {
    assert.equal(escapeHtml('<img src=x onerror="alert(1)">'), "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;")
    assert.equal(escapeHtml("A & B 'c'"), "A &amp; B &#39;c&#39;")
    assert.equal(escapeHtml(undefined), "")
  })

  it("l'adresse e-mail est plausible et sans balise", () => {
    assert.equal(isPlausibleEmail("client@example.test"), true)
    for (const bad of ["", "sans-arobase", "a@b", "<script>@x.y", "a b@c.d", 12, null, `${"a".repeat(190)}@x.yz`]) {
      assert.equal(isPlausibleEmail(bad), false, String(bad))
    }
  })

  it("un champ texte optionnel est borné", () => {
    assert.equal(optionalText("  abc  ", 2), "ab")
    assert.equal(optionalText(42, 10), undefined)
    assert.equal(optionalText("   ", 10), undefined)
  })

  it("un jeton d'accès client a la forme d'un base64url de 32 octets", () => {
    assert.equal(isClientAccessTokenShape("a".repeat(43)), true)
    assert.equal(isClientAccessTokenShape("Ab0_-".repeat(9)), true)
    for (const bad of ["court", "' OR 1=1 --", "<script>alert(1)</script>xxxxxxxxxxxxxxxxxxxxxxx", "a".repeat(129), 123, null, {}]) {
      assert.equal(isClientAccessTokenShape(bad), false, String(bad))
    }
  })
})

describe("Turnstile : l'en-tête Host ne choisit pas la clé de test en production", () => {
  const base = { configured: "cle-reelle", localTestSecret: "cle-test" }

  it("X-Forwarded-Host: localhost en production garde la vraie clé", () => {
    for (const host of ["localhost", "127.0.0.1:3000", "evil.localhost", "LOCALHOST"]) {
      assert.equal(turnstileSecretFor({ ...base, host, nodeEnv: "production" }), "cle-reelle", host)
    }
  })

  it("en développement local la clé de test reste disponible", () => {
    assert.equal(turnstileSecretFor({ ...base, host: "localhost:3000", nodeEnv: "development" }), "cle-test")
  })

  it("un hôte public utilise la clé configurée, absente si vide", () => {
    assert.equal(turnstileSecretFor({ ...base, host: "amenglobal.tn", nodeEnv: "development" }), "cle-reelle")
    assert.equal(turnstileSecretFor({ ...base, configured: "  ", host: "amenglobal.tn", nodeEnv: "production" }), undefined)
    assert.equal(turnstileSecretFor({ ...base, configured: undefined, host: "localhost", nodeEnv: "production" }), undefined)
  })
})

describe("en-têtes des fichiers servis par l'application", () => {
  it("SVG, HTML et XML ne sont jamais affichés en ligne", () => {
    for (const type of ["image/svg+xml", "text/html", "application/xhtml+xml", "text/xml", "application/javascript"]) {
      const headers = storedFileHeaders({ mimeType: type, filename: "piece", mode: "inline" })
      assert.equal(headers["Content-Type"], "application/octet-stream", type)
      assert.match(headers["Content-Disposition"], /^attachment;/, type)
      assert.match(headers["Content-Security-Policy"] ?? "", /sandbox/, type)
      assert.equal(headers["X-Content-Type-Options"], "nosniff")
    }
  })

  it("images et PDF restent affichables en ligne", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp", "application/pdf"]) {
      assert.equal(isInlineSafeType(type), true)
      assert.match(storedFileHeaders({ mimeType: type, filename: "piece", mode: "inline" })["Content-Disposition"], /^inline;/)
    }
    assert.equal(storedFileHeaders({ mimeType: "application/pdf", filename: "f", mode: "inline" })["Content-Security-Policy"], undefined)
    assert.match(storedFileHeaders({ mimeType: "image/png", filename: "f", mode: "inline" })["Content-Security-Policy"] ?? "", /sandbox/)
  })

  it("un type absent devient binaire et téléchargé", () => {
    const headers = storedFileHeaders({ mimeType: null, filename: "x", mode: "inline" })
    assert.equal(headers["Content-Type"], "application/octet-stream")
    assert.match(headers["Content-Disposition"], /^attachment;/)
  })

  it("le nom de fichier ne casse pas l'en-tête et reste lisible en UTF-8", () => {
    const header = contentDispositionHeader("attachment", 'fac"ture\r\nSet-Cookie: x=1\\.pdf')
    assert.equal(/[\r\n]/.test(header), false)
    assert.equal((header.match(/"/g) ?? []).length, 2)
    const arabic = contentDispositionHeader("attachment", "فاتورة.pdf")
    assert.match(arabic, /filename="_+\.pdf"; filename\*=UTF-8''/)
    assert.equal(/[^\x20-\x7e]/.test(arabic), false)
  })

  it("l'aperçu d'un partage reste en ligne, le téléchargement en pièce jointe", () => {
    assert.match(shareContentDisposition("contrat.pdf", "GET"), /^inline;/)
    assert.match(shareContentDisposition("contrat.pdf", "POST"), /^attachment;/)
  })
})
