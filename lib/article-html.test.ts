import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { sanitizeArticleHtml } from "./article-html"

describe("HTML public des articles", () => {
  it("retire les scripts, les gestionnaires d'événements, les URL javascript et le SVG", () => {
    const dirty = [
      "<p onclick=\"alert(1)\">Bonjour</p>",
      "<script>alert(1)</script>",
      "<a href=\"javascript:alert(1)\">lien</a>",
      "<svg><script>alert(1)</script></svg>",
      "<img src=\"https://example.com/logo.svg\" alt=\"x\">",
    ].join("")
    const clean = sanitizeArticleHtml(dirty)
    assert.match(clean, /Bonjour/)
    assert.doesNotMatch(clean, /script|onclick|javascript:|<svg|logo\.svg/i)
  })

  it("conserve un titre, une liste et un lien https", () => {
    const clean = sanitizeArticleHtml("<h2>Titre</h2><ul><li><strong>Point</strong></li></ul><a href=\"https://example.com/page\">Lire</a>")
    assert.match(clean, /<h2>Titre<\/h2>/)
    assert.match(clean, /<li><strong>Point<\/strong><\/li>/)
    assert.match(clean, /href="https:\/\/example.com\/page"/)
  })
})
