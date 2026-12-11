import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { assessDocumentUpload, assessMediaUpload } from "./document-file-policy"

const text = (value: string) => new TextEncoder().encode(value)
const PDF = text("%PDF-1.7\n%âãÏÓ\n1 0 obj")
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13])
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46])
const WEBP = new Uint8Array([...text("RIFF"), 0x24, 0, 0, 0, ...text("WEBPVP8 ")])
const MP4 = new Uint8Array([0, 0, 0, 0x20, ...text("ftypisom"), 0, 0, 2, 0])
const AVI = new Uint8Array([...text("RIFF"), 0, 0, 0, 0, ...text("AVI LIST")])
const HTML = text("<!DOCTYPE html><html><script>alert(document.domain)</script>")

function doc(filename: string, declaredType: string, bytes: Uint8Array, size = bytes.length) {
  return assessDocumentUpload({ authenticated: true, hasCreatePermission: true, filename, declaredType, size, bytes })
}

describe("AppSec — politique des documents", () => {
  it("refuse les doubles extensions actives", () => {
    assert.equal(doc("facture.pdf.html", "application/pdf", PDF).ok, false)
    assert.equal(doc("photo.jpg.svg", "image/jpeg", JPEG).ok, false)
    assert.equal(doc("rapport.pdf.exe", "application/pdf", PDF).ok, false)
  })

  it("refuse un MIME usurpé dont la signature ne correspond pas", () => {
    const verdict = doc("photo.png", "image/png", HTML)
    assert.equal(verdict.ok, false)
    assert.equal(doc("facture.pdf", "application/pdf", JPEG).ok, false)
  })

  it("refuse SVG et polyglottes contenant du balisage actif", () => {
    assert.equal(doc("logo.svg", "image/svg+xml", text("<svg onload=alert(1)>")).ok, false)
    const gifScript = new Uint8Array([...text("GIF89a"), ...text("<script>alert(1)</script>")])
    assert.equal(doc("anim.gif", "image/gif", gifScript).ok, false)
  })

  it("refuse les fichiers vides, trop gros ou non authentifiés", () => {
    assert.equal(doc("vide.pdf", "application/pdf", new Uint8Array()).ok, false)
    assert.equal(doc("gros.pdf", "application/pdf", PDF, 500 * 1024 * 1024).ok, false)
    const anonymous = assessDocumentUpload({
      authenticated: false,
      hasCreatePermission: true,
      filename: "a.pdf",
      declaredType: "application/pdf",
      size: PDF.length,
      bytes: PDF,
    })
    assert.equal(anonymous.ok, false)
  })

  it("accepte un PDF cohérent", () => {
    assert.deepEqual(doc("Facture 2026.pdf", "application/pdf", PDF), { ok: true })
  })
})

describe("AppSec — médias publiés sur Blob public", () => {
  const max = 5 * 1024 * 1024

  it("l'extension vient du type vérifié, jamais du nom client", () => {
    const verdict = assessMediaUpload({ kind: "video", declaredType: "video/mp4", size: MP4.length, bytes: MP4, maxBytes: max })
    assert.deepEqual(verdict, { ok: true, extension: "mp4", contentType: "video/mp4" })
  })

  it("refuse une page HTML déclarée vidéo ou image", () => {
    assert.equal(assessMediaUpload({ kind: "video", declaredType: "video/mp4", size: HTML.length, bytes: HTML, maxBytes: max }).ok, false)
    assert.equal(assessMediaUpload({ kind: "image", declaredType: "image/png", size: HTML.length, bytes: HTML, maxBytes: max }).ok, false)
  })

  it("refuse les types hors liste blanche (SVG, HTML, GIF côté média)", () => {
    for (const type of ["image/svg+xml", "text/html", "image/gif", "application/octet-stream", ""]) {
      assert.equal(assessMediaUpload({ kind: "image", declaredType: type, size: PNG.length, bytes: PNG, maxBytes: max }).ok, false, type)
    }
  })

  it("refuse le mélange de familles (image déclarée vidéo)", () => {
    assert.equal(assessMediaUpload({ kind: "video", declaredType: "image/png", size: PNG.length, bytes: PNG, maxBytes: max }).ok, false)
  })

  it("vérifie les signatures JPEG, PNG, WebP, AVI", () => {
    assert.equal(assessMediaUpload({ kind: "image", declaredType: "image/jpeg", size: JPEG.length, bytes: JPEG, maxBytes: max }).ok, true)
    assert.equal(assessMediaUpload({ kind: "image", declaredType: "image/png", size: PNG.length, bytes: PNG, maxBytes: max }).ok, true)
    assert.equal(assessMediaUpload({ kind: "image", declaredType: "image/webp", size: WEBP.length, bytes: WEBP, maxBytes: max }).ok, true)
    assert.equal(assessMediaUpload({ kind: "video", declaredType: "video/x-msvideo", size: AVI.length, bytes: AVI, maxBytes: max }).ok, true)
    assert.equal(assessMediaUpload({ kind: "image", declaredType: "image/webp", size: AVI.length, bytes: AVI, maxBytes: max }).ok, false)
  })

  it("applique la taille maximale et refuse le vide", () => {
    assert.equal(assessMediaUpload({ kind: "image", declaredType: "image/png", size: max + 1, bytes: PNG, maxBytes: max }).ok, false)
    assert.equal(assessMediaUpload({ kind: "image", declaredType: "image/png", size: 0, bytes: new Uint8Array(), maxBytes: max }).ok, false)
  })

  it("normalise image/jpg en image/jpeg", () => {
    const verdict = assessMediaUpload({ kind: "image", declaredType: "image/jpg", size: JPEG.length, bytes: JPEG, maxBytes: max })
    assert.deepEqual(verdict, { ok: true, extension: "jpg", contentType: "image/jpeg" })
  })
})
