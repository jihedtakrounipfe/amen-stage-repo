import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { escapeHtml, escapeHtmlMultiline, headerSafe, safeHref, serializeJsonLd } from "./appsec-output"

describe("AppSec — sérialisation JSON-LD", () => {
  it("ne laisse jamais fermer la balise <script> depuis une donnée catalogue", () => {
    const product = { name: "</script><script>alert(document.cookie)</script>", description: "<!-- x -->" }
    const out = serializeJsonLd({ "@type": "Product", ...product })
    assert.doesNotMatch(out, /<\/script/i)
    assert.doesNotMatch(out, /<!--/)
    assert.doesNotMatch(out, /[<>]/)
    assert.deepEqual(JSON.parse(out), { "@type": "Product", ...product })
  })

  it("échappe & et les séparateurs de ligne Unicode sans altérer les données", () => {
    const value = { name: "A & B\u2028C\u2029D" }
    const out = serializeJsonLd(value)
    assert.doesNotMatch(out, /[&\u2028\u2029]/)
    assert.deepEqual(JSON.parse(out), value)
  })
})

describe("AppSec — gabarits e-mail", () => {
  it("échappe les balises et attributs injectés dans le HTML", () => {
    const payload = `<img src=x onerror="alert(1)"><a href='https://evil.example'>Payer</a>`
    const out = escapeHtml(payload)
    assert.doesNotMatch(out, /[<>"']/)
    assert.equal(escapeHtml(null), "")
  })

  it("conserve les retours à la ligne d'un message échappé", () => {
    assert.equal(escapeHtmlMultiline("a<b>\nc"), "a&lt;b&gt;<br>c")
  })

  it("retire CR/LF des en-têtes (injection Bcc/Subject)", () => {
    const subject = headerSafe("Devis\r\nBcc: victime@example.com\r\n\r\n<html>")
    assert.doesNotMatch(subject, /[\r\n]/)
    assert.ok(subject.length <= 200)
    assert.equal(headerSafe("x".repeat(500)).length, 200)
  })

  it("n'accepte que des liens http(s) ou relatifs dans les e-mails", () => {
    assert.equal(safeHref("javascript:alert(1)"), "#")
    assert.equal(safeHref("data:text/html,<script>alert(1)</script>"), "#")
    assert.equal(safeHref("//evil.example/x"), "#")
    assert.equal(safeHref("https://site.example/share/abc"), "https://site.example/share/abc")
    assert.equal(safeHref('https://a.example/"><script>'), "https://a.example/&quot;&gt;&lt;script&gt;")
    assert.equal(safeHref("/share/token"), "/share/token")
  })
})
