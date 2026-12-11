import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { sanitizeAnnounceMarkup, sanitizeArticleHtml } from "./article-html"

const ACTIVE_TAGS = /<script|<iframe|<object|<embed|<style|<svg|<math|<form|<noscript|\son\w+\s*=/i
const ACTIVE_URLS = /(?:href|src|action|style)\s*=\s*["']?[^"'>]*(?:javascript:|vbscript:|data:text)|url\s*\(/i

/** Les valeurs d'attributs sont du texte échappé : seules les balises et les URL réellement émises comptent. */
function assertInert(html: string) {
  assert.doesNotMatch(html.replace(/"[^"]*"|'[^']*'/g, '""'), ACTIVE_TAGS)
  assert.doesNotMatch(html, ACTIVE_URLS)
}

const PAYLOADS = [
  `<img src=x onerror=alert(1)>`,
  `<img/onerror=alert(1) src=x>`,
  `<scr<script>ipt>alert(1)</script>`,
  `<a href="jav&#x61;script:alert(1)">x</a>`,
  `<a href="&#106;avascript:alert(1)">x</a>`,
  `<a href="  javascript:alert(1)">x</a>`,
  `<a href="java\tscript:alert(1)">x</a>`,
  `<a href="vbscript:msgbox(1)">x</a>`,
  `<a href="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==">x</a>`,
  `<iframe src="https://evil.example"></iframe>`,
  `<object data="x.swf"></object><embed src="x.swf">`,
  `<svg><animate onbegin=alert(1) attributeName=x dur=1s>`,
  `<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>`,
  `<form action="https://evil.example"><input name=password></form>`,
  `<div style="background:url(javascript:alert(1))" onmouseover="alert(1)">survol</div>`,
  `<style>@import 'https://evil.example/x.css'</style>`,
  `<noscript><p title="</noscript><img src=x onerror=alert(1)>">`,
  `<details open ontoggle=alert(1)>`,
  `<body onload=alert(1)>`,
]

describe("AppSec — sanitizer des articles, actualités et veille légale", () => {
  for (const payload of PAYLOADS) {
    it(`neutralise ${payload.slice(0, 60)}`, () => {
      assertInert(sanitizeArticleHtml(payload))
    })
  }

  it("retire l'attribut style et les images SVG/data", () => {
    const out = sanitizeArticleHtml(`<p style="position:fixed;top:0">x</p><img src="data:image/png;base64,AAAA"><img src="https://cdn.example/a.svg?x=1">`)
    assert.doesNotMatch(out, /style=|data:|\.svg/)
  })

  it("refuse les URL protocol-relative", () => {
    assert.doesNotMatch(sanitizeArticleHtml(`<a href="//evil.example">x</a>`), /evil\.example/)
  })
})

describe("AppSec — sanitizer des annonces boutique (Amen Shop / Tritonis Shop)", () => {
  for (const payload of PAYLOADS) {
    it(`neutralise ${payload.slice(0, 60)}`, () => {
      assertInert(sanitizeAnnounceMarkup(payload))
    })
  }

  it("conserve la mise en page des gabarits (classes, styles, image https, lien)", () => {
    const ad = `<div class="shop-ad shop-ad--hero" style="background:#123456"><div class="shop-ad__title">Promo</div><img src="https://cdn.example/p.webp" alt="Produit"><a class="shop-ad__cta" href="/gros/produits/1">Voir</a></div>`
    const out = sanitizeAnnounceMarkup(ad)
    assert.match(out, /class="shop-ad shop-ad--hero"/)
    assert.match(out, /style="background:#123456"/)
    assert.match(out, /src="https:\/\/cdn\.example\/p\.webp"/)
    assert.match(out, /href="\/gros\/produits\/1"/)
  })

  it("ajoute rel=noopener aux liens target=_blank (tabnabbing)", () => {
    const out = sanitizeAnnounceMarkup(`<a href="https://partner.example" target="_blank">x</a>`)
    assert.match(out, /rel="noopener noreferrer"/)
  })
})
