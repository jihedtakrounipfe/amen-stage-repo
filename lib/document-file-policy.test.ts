import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { MAX_FILE_SIZE } from "./document-constants"
import { assessDocumentUpload } from "./document-file-policy"

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])
const SVG = new TextEncoder().encode("<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>")

function upload(overrides: Partial<Parameters<typeof assessDocumentUpload>[0]> = {}) {
  return assessDocumentUpload({
    authenticated: true,
    hasCreatePermission: true,
    filename: "preuve.png",
    declaredType: "image/png",
    size: PNG.length,
    bytes: PNG,
    ...overrides,
  })
}

describe("dépôt de document", () => {
  it("refuse un appelant anonyme ou sans permission", () => {
    assert.equal(upload({ authenticated: false }).ok, false)
    assert.equal(upload({ hasCreatePermission: false }).ok, false)
    const denied = upload({ hasCreatePermission: false })
    assert.equal(denied.ok, false)
    if (!denied.ok) assert.equal(denied.error, "Non autorisé")
  })

  it("refuse un SVG, même déguisé en PNG", () => {
    const declared = upload({ filename: "logo.svg", declaredType: "image/svg+xml", size: SVG.length, bytes: SVG })
    const disguised = upload({ filename: "preuve.png", declaredType: "image/png", size: SVG.length, bytes: SVG })
    assert.equal(declared.ok, false)
    assert.equal(disguised.ok, false)
    if (!declared.ok) assert.match(declared.error, /SVG/)
    if (!disguised.ok) assert.match(disguised.error, /SVG/)
  })

  it("refuse un contenu qui ne correspond pas au type annoncé", () => {
    const text = new TextEncoder().encode("ceci n'est pas un png")
    const verdict = upload({ size: text.length, bytes: text })
    assert.equal(verdict.ok, false)
    if (!verdict.ok) assert.match(verdict.error, /contenu/)
  })

  it("refuse un fichier trop volumineux", () => {
    const verdict = upload({ size: MAX_FILE_SIZE + 1 })
    assert.equal(verdict.ok, false)
    if (!verdict.ok) assert.match(verdict.error, /volumineux/)
  })

  it("accepte un PNG autorisé", () => {
    assert.deepEqual(upload(), { ok: true })
  })
})
